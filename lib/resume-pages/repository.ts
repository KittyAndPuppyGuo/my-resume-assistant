import type { PoolClient, QueryResultRow } from "pg";
import { getDb } from "@/lib/db";
import {
  createEmptyResumeContent,
  createPublicContent,
  normalizeResumeContent,
  type PublishedResumePage,
  type ResumePageContent,
  type ResumePageRecord,
  type ThemeConfig,
  type ThemeKey,
} from "@/lib/resume-pages/types";
import {
  normalizeThemeConfig,
  isThemeKey,
} from "@/lib/resume-pages/themes";

interface PageRow extends QueryResultRow {
  id: string;
  user_id: string;
  title: string;
  slug: string;
  state: "active" | "archived";
  source_kind: "pdf" | "analysis";
  source_resume_id: string | null;
  source_analysis_id: string | null;
  draft_content: unknown;
  schema_version: number;
  revision: number;
  theme_key: string;
  theme_config: unknown;
  generation_status: "idle" | "generating" | "succeeded" | "failed";
  generation_error: string | null;
  last_generated_at: Date | string | null;
  created_at: Date | string;
  updated_at: Date | string;
  publication_source_revision: number | null;
  published_at: Date | string | null;
  publication_is_indexable: boolean | null;
}

interface PublicationRow extends QueryResultRow {
  page_id: string;
  username: string;
  slug: string;
  content: unknown;
  theme_key: string;
  theme_config: unknown;
  seo: unknown;
  is_indexable: boolean;
  published_at: Date | string;
}

interface GenerationRow extends QueryResultRow {
  id: string;
  source_kind: "pdf" | "analysis";
  source_resume_id: string | null;
  source_analysis_id: string | null;
  extracted_text: string | null;
  resume_title: string | null;
  job_title: string | null;
  job_description: string | null;
  analysis_result: unknown;
}

export interface GenerationContext {
  pageId: string;
  sourceKind: "pdf" | "analysis";
  resumeText: string;
  resumeTitle: string;
  jobTitle: string;
  jobDescription: string;
  analysisResult: unknown;
}

export type UpdatePageResult =
  | { ok: true; page: ResumePageRecord }
  | { ok: false; reason: "not_found" | "conflict" | "slug_taken" };

export type PublishPageResult =
  | {
      ok: true;
      username: string;
      slug: string;
      publishedAt: string;
      isIndexable: boolean;
    }
  | {
      ok: false;
      reason:
        | "not_found"
        | "conflict"
        | "invalid_content"
        | "username_locked"
        | "username_taken"
        | "slug_taken";
      details?: string[];
      username?: string;
    };

const PAGE_SELECT = `
  select
    p.id,
    p.user_id,
    p.title,
    p.slug,
    p.state,
    p.source_kind,
    p.source_resume_id,
    p.source_analysis_id,
    p.draft_content,
    p.schema_version,
    p.revision,
    p.theme_key,
    p.theme_config,
    p.generation_status,
    p.generation_error,
    p.last_generated_at,
    p.created_at,
    p.updated_at,
    pub.source_revision as publication_source_revision,
    pub.published_at,
    pub.is_indexable as publication_is_indexable
  from public.resume_pages p
  left join public.resume_page_publications pub on pub.page_id = p.id
`;

function toIso(value: Date | string): string {
  return value instanceof Date
    ? value.toISOString()
    : new Date(value).toISOString();
}

function mapPage(row: PageRow): ResumePageRecord {
  const themeKey: ThemeKey = isThemeKey(row.theme_key)
    ? row.theme_key
    : "clean-pro";
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    slug: row.slug,
    state: row.state,
    sourceKind: row.source_kind,
    sourceResumeId: row.source_resume_id,
    sourceAnalysisId: row.source_analysis_id,
    content: normalizeResumeContent(row.draft_content),
    schemaVersion: row.schema_version,
    revision: row.revision,
    themeKey,
    themeConfig: normalizeThemeConfig(themeKey, row.theme_config),
    generationStatus: row.generation_status,
    generationError: row.generation_error,
    lastGeneratedAt: row.last_generated_at
      ? toIso(row.last_generated_at)
      : null,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
    publication:
      row.publication_source_revision !== null && row.published_at
        ? {
            sourceRevision: row.publication_source_revision,
            publishedAt: toIso(row.published_at),
            isIndexable: row.publication_is_indexable === true,
          }
        : null,
  };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505"
  );
}

function slugify(value: string): string {
  const ascii = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return ascii.length >= 2 ? ascii : "home";
}

async function uniqueSlug(
  client: PoolClient,
  userId: string,
  hint: string,
): Promise<string> {
  const base = slugify(hint);
  const result = await client.query<{ slug: string }>(
    `select slug from public.resume_pages where user_id = $1`,
    [userId],
  );
  const taken = new Set(result.rows.map((row) => row.slug));
  if (!taken.has(base)) return base;
  for (let suffix = 2; suffix < 1000; suffix += 1) {
    const candidate = `${base}-${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}

async function ensureProfile(client: PoolClient, userId: string) {
  await client.query(
    `insert into public.profiles (id, display_name)
     values ($1, $2)
     on conflict (id) do nothing`,
    [userId, "求职者"],
  );
}

export async function listResumePages(userId: string) {
  const result = await getDb().query<PageRow>(
    `${PAGE_SELECT}
     where p.user_id = $1 and p.state = 'active'
     order by p.updated_at desc`,
    [userId],
  );
  return result.rows.map(mapPage);
}

export async function getOwnedResumePage(
  userId: string,
  pageId: string,
): Promise<ResumePageRecord | null> {
  const result = await getDb().query<PageRow>(
    `${PAGE_SELECT}
     where p.id = $1 and p.user_id = $2 and p.state = 'active'`,
    [pageId, userId],
  );
  return result.rows[0] ? mapPage(result.rows[0]) : null;
}

export async function getProfileUsername(
  userId: string,
): Promise<string | null> {
  const result = await getDb().query<{ username: string | null }>(
    `select username from public.profiles where id = $1`,
    [userId],
  );
  return result.rows[0]?.username ?? null;
}

export async function createPdfResumePage(
  userId: string,
  input: {
    resumeText: string;
    fileName: string;
    targetRole?: string;
    themeKey: ThemeKey;
    themeConfig: ThemeConfig;
  },
): Promise<ResumePageRecord> {
  const db = getDb();
  const client = await db.connect();
  try {
    await client.query("begin");
    await ensureProfile(client, userId);
    const resume = await client.query<{ id: string }>(
      `insert into public.resumes (user_id, title, extracted_text, char_count)
       values ($1, $2, $3, $4)
       returning id`,
      [
        userId,
        input.fileName.slice(0, 180) || "上传简历",
        input.resumeText,
        input.resumeText.length,
      ],
    );
    const title = input.targetRole?.trim()
      ? `${input.targetRole.trim().slice(0, 60)} · 在线主页`
      : "我的在线简历页";
    const slug = await uniqueSlug(
      client,
      userId,
      input.targetRole || input.fileName || "home",
    );
    const page = await client.query<PageRow>(
      `insert into public.resume_pages
         (user_id, title, slug, source_kind, source_resume_id,
          draft_content, theme_key, theme_config)
       values ($1, $2, $3, 'pdf', $4, $5::jsonb, $6, $7::jsonb)
       returning
         id, user_id, title, slug, state, source_kind, source_resume_id,
         source_analysis_id, draft_content, schema_version, revision,
         theme_key, theme_config, generation_status, generation_error,
         last_generated_at, created_at, updated_at,
         null::integer as publication_source_revision,
         null::timestamptz as published_at,
         null::boolean as publication_is_indexable`,
      [
        userId,
        title,
        slug,
        resume.rows[0].id,
        JSON.stringify(createEmptyResumeContent()),
        input.themeKey,
        JSON.stringify(input.themeConfig),
      ],
    );
    await client.query("commit");
    return mapPage(page.rows[0]);
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

export async function createAnalysisResumePage(
  userId: string,
  input: {
    analysisId: string;
    targetRole?: string;
    themeKey: ThemeKey;
    themeConfig: ThemeConfig;
  },
): Promise<ResumePageRecord | null> {
  const db = getDb();
  const client = await db.connect();
  try {
    await client.query("begin");
    await ensureProfile(client, userId);
    const source = await client.query<{
      resume_id: string | null;
      resume_title: string | null;
      job_title: string | null;
    }>(
      `select r.id as resume_id, r.title as resume_title, j.title as job_title
       from public.analyses a
       left join public.resumes r on r.id = a.resume_id
       left join public.jobs j on j.id = a.job_id
       where a.id = $1 and a.user_id = $2 and a.status = 'success'`,
      [input.analysisId, userId],
    );
    if (!source.rows[0]) {
      await client.query("rollback");
      return null;
    }
    const sourceRow = source.rows[0];
    const sourceTitle =
      input.targetRole?.trim() ||
      sourceRow.job_title ||
      sourceRow.resume_title ||
      "在线主页";
    const title = `${sourceTitle.slice(0, 60)} · 在线主页`;
    const slug = await uniqueSlug(client, userId, sourceTitle);
    const page = await client.query<PageRow>(
      `insert into public.resume_pages
         (user_id, title, slug, source_kind, source_resume_id, source_analysis_id,
          draft_content, theme_key, theme_config)
       values ($1, $2, $3, 'analysis', $4, $5, $6::jsonb, $7, $8::jsonb)
       returning
         id, user_id, title, slug, state, source_kind, source_resume_id,
         source_analysis_id, draft_content, schema_version, revision,
         theme_key, theme_config, generation_status, generation_error,
         last_generated_at, created_at, updated_at,
         null::integer as publication_source_revision,
         null::timestamptz as published_at,
         null::boolean as publication_is_indexable`,
      [
        userId,
        title,
        slug,
        sourceRow.resume_id,
        input.analysisId,
        JSON.stringify(createEmptyResumeContent()),
        input.themeKey,
        JSON.stringify(input.themeConfig),
      ],
    );
    await client.query("commit");
    return mapPage(page.rows[0]);
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

export async function getGenerationContext(
  userId: string,
  pageId: string,
): Promise<GenerationContext | null> {
  const result = await getDb().query<GenerationRow>(
    `select
       p.id,
       p.source_kind,
       p.source_resume_id,
       p.source_analysis_id,
       r.extracted_text,
       r.title as resume_title,
       j.title as job_title,
       j.description_text as job_description,
       a.result as analysis_result
     from public.resume_pages p
     left join public.resumes r on r.id = p.source_resume_id
     left join public.analyses a on a.id = p.source_analysis_id
     left join public.jobs j on j.id = a.job_id
     where p.id = $1 and p.user_id = $2 and p.state = 'active'`,
    [pageId, userId],
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    pageId: row.id,
    sourceKind: row.source_kind,
    resumeText: row.extracted_text ?? "",
    resumeTitle: row.resume_title ?? "简历",
    jobTitle: row.job_title ?? "",
    jobDescription: row.job_description ?? "",
    analysisResult: row.analysis_result ?? null,
  };
}

export async function claimGeneration(
  userId: string,
  pageId: string,
): Promise<"claimed" | "not_found" | "busy"> {
  const result = await getDb().query(
    `update public.resume_pages
     set generation_status = 'generating',
         generation_error = null,
         generation_started_at = now()
     where id = $1
       and user_id = $2
       and state = 'active'
       and (
         generation_status <> 'generating'
         or generation_started_at is null
         or generation_started_at < now() - interval '2 minutes'
       )
     returning id`,
    [pageId, userId],
  );
  if (result.rowCount) return "claimed";
  const exists = await getOwnedResumePage(userId, pageId);
  return exists ? "busy" : "not_found";
}

export async function completeGeneration(
  userId: string,
  pageId: string,
  content: ResumePageContent,
  totalTokens: number,
): Promise<ResumePageRecord | null> {
  const db = getDb();
  const client = await db.connect();
  try {
    await client.query("begin");
    const updated = await client.query<PageRow>(
      `update public.resume_pages
       set draft_content = $3::jsonb,
           generation_status = 'succeeded',
           generation_error = null,
           last_generated_at = now(),
           updated_at = now(),
           revision = revision + 1
       where id = $1 and user_id = $2 and state = 'active'
       returning
         id, user_id, title, slug, state, source_kind, source_resume_id,
         source_analysis_id, draft_content, schema_version, revision,
         theme_key, theme_config, generation_status, generation_error,
         last_generated_at, created_at, updated_at,
         null::integer as publication_source_revision,
         null::timestamptz as published_at,
         null::boolean as publication_is_indexable`,
      [pageId, userId, JSON.stringify(content)],
    );
    if (!updated.rows[0]) {
      await client.query("rollback");
      return null;
    }
    await client.query(
      `insert into public.usage_events
         (user_id, resume_page_id, event_type, tokens_used, metadata)
       values ($1, $2, 'page_generation', $3, $4::jsonb)`,
      [
        userId,
        pageId,
        Math.max(0, Math.round(totalTokens)),
        JSON.stringify({ source: "ai" }),
      ],
    );
    await client.query("commit");
    const page = mapPage(updated.rows[0]);
    const publication = await getOwnedResumePage(userId, pageId);
    return publication ?? page;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

export async function failGeneration(
  userId: string,
  pageId: string,
  message: string,
) {
  await getDb().query(
    `update public.resume_pages
     set generation_status = 'failed',
         generation_error = $3,
         updated_at = now()
     where id = $1 and user_id = $2 and generation_status = 'generating'`,
    [pageId, userId, message.slice(0, 500)],
  );
}

export async function updateResumePage(
  userId: string,
  pageId: string,
  input: {
    title: string;
    slug: string;
    content: ResumePageContent;
    themeKey: ThemeKey;
    themeConfig: ThemeConfig;
    revision: number;
  },
): Promise<UpdatePageResult> {
  try {
    const result = await getDb().query<{ id: string }>(
      `update public.resume_pages
       set title = $4,
           slug = $5,
           draft_content = $6::jsonb,
           theme_key = $7,
           theme_config = $8::jsonb,
           revision = revision + 1,
           updated_at = now()
       where id = $1
         and user_id = $2
         and revision = $3
         and state = 'active'
       returning id`,
      [
        pageId,
        userId,
        input.revision,
        input.title,
        input.slug,
        JSON.stringify(input.content),
        input.themeKey,
        JSON.stringify(input.themeConfig),
      ],
    );
    if (!result.rows[0]) {
      const existing = await getOwnedResumePage(userId, pageId);
      return {
        ok: false,
        reason: existing ? "conflict" : "not_found",
      };
    }
    const page = await getOwnedResumePage(userId, pageId);
    return page
      ? { ok: true, page }
      : { ok: false, reason: "not_found" };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { ok: false, reason: "slug_taken" };
    }
    throw error;
  }
}

export async function publishResumePage(
  userId: string,
  pageId: string,
  input: {
    username: string;
    slug: string;
    isIndexable: boolean;
    expectedRevision: number;
  },
): Promise<PublishPageResult> {
  const db = getDb();
  const client = await db.connect();
  try {
    await client.query("begin");
    await ensureProfile(client, userId);
    const pageResult = await client.query<PageRow>(
      `select
         p.id, p.user_id, p.title, p.slug, p.state, p.source_kind,
         p.source_resume_id, p.source_analysis_id, p.draft_content,
         p.schema_version, p.revision, p.theme_key, p.theme_config,
         p.generation_status, p.generation_error, p.last_generated_at,
         p.created_at, p.updated_at,
         null::integer as publication_source_revision,
         null::timestamptz as published_at,
         null::boolean as publication_is_indexable
       from public.resume_pages p
       where p.id = $1 and p.user_id = $2 and p.state = 'active'
       for update`,
      [pageId, userId],
    );
    const row = pageResult.rows[0];
    if (!row) {
      await client.query("rollback");
      return { ok: false, reason: "not_found" };
    }
    if (row.revision !== input.expectedRevision) {
      await client.query("rollback");
      return { ok: false, reason: "conflict" };
    }
    const content = createPublicContent(normalizeResumeContent(row.draft_content));
    const details: string[] = [];
    if (!content.basics.fullName) details.push("请填写姓名");
    if (!content.basics.headline) details.push("请填写个人定位");
    if (!content.contacts.some((contact) => contact.isPublic)) {
      details.push("请至少公开一种联系方式");
    }
    if (!content.actions.primaryLabel && content.contacts.length === 0) {
      details.push("请设置行动按钮或公开联系方式");
    }
    if (details.length > 0) {
      await client.query("rollback");
      return { ok: false, reason: "invalid_content", details };
    }

    const profileResult = await client.query<{
      username: string | null;
      display_name: string | null;
    }>(
      `select username, display_name
       from public.profiles
       where id = $1
       for update`,
      [userId],
    );
    const profile = profileResult.rows[0];
    if (profile.username && profile.username !== input.username) {
      await client.query("rollback");
      return {
        ok: false,
        reason: "username_locked",
        username: profile.username,
      };
    }
    if (!profile.username) {
      try {
        await client.query(
          `update public.profiles
           set username = $2, username_changed_at = now(), updated_at = now()
           where id = $1`,
          [userId, input.username],
        );
      } catch (error) {
        await client.query("rollback");
        if (isUniqueViolation(error)) {
          return { ok: false, reason: "username_taken" };
        }
        throw error;
      }
    }

    const themeKey: ThemeKey = isThemeKey(row.theme_key)
      ? row.theme_key
      : "clean-pro";
    const themeConfig = normalizeThemeConfig(themeKey, row.theme_config);
    const seo = {
      title: `${content.basics.fullName} · ${content.basics.headline}`,
      description:
        content.basics.subheadline ||
        content.about.slice(0, 160) ||
        `${content.basics.fullName}的在线求职主页`,
    };
    try {
      await client.query(
        `update public.resume_pages
         set slug = $3, updated_at = now()
         where id = $1 and user_id = $2`,
        [pageId, userId, input.slug],
      );
    } catch (error) {
      await client.query("rollback");
      if (isUniqueViolation(error)) {
        return { ok: false, reason: "slug_taken" };
      }
      throw error;
    }

    const publication = await client.query<{ published_at: Date | string }>(
      `insert into public.resume_page_publications
         (page_id, source_revision, content, schema_version, theme_key,
          theme_config, seo, is_indexable, published_at, updated_at)
       values ($1, $2, $3::jsonb, $4, $5, $6::jsonb, $7::jsonb, $8, now(), now())
       on conflict (page_id) do update
       set source_revision = excluded.source_revision,
           content = excluded.content,
           schema_version = excluded.schema_version,
           theme_key = excluded.theme_key,
           theme_config = excluded.theme_config,
           seo = excluded.seo,
           is_indexable = excluded.is_indexable,
           published_at = now(),
           updated_at = now()
       returning published_at`,
      [
        pageId,
        row.revision,
        JSON.stringify(content),
        row.schema_version,
        themeKey,
        JSON.stringify(themeConfig),
        JSON.stringify(seo),
        input.isIndexable,
      ],
    );
    await client.query("commit");
    return {
      ok: true,
      username: input.username,
      slug: input.slug,
      publishedAt: toIso(publication.rows[0].published_at),
      isIndexable: input.isIndexable,
    };
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

export async function unpublishResumePage(
  userId: string,
  pageId: string,
): Promise<"ok" | "not_found"> {
  const owned = await getOwnedResumePage(userId, pageId);
  if (!owned) return "not_found";
  await getDb().query(
    `delete from public.resume_page_publications pub
     using public.resume_pages p
     where pub.page_id = p.id
       and p.id = $1
       and p.user_id = $2`,
    [pageId, userId],
  );
  return "ok";
}

export async function deleteResumePage(
  userId: string,
  pageId: string,
): Promise<"ok" | "not_found"> {
  const result = await getDb().query(
    `delete from public.resume_pages where id = $1 and user_id = $2 returning id`,
    [pageId, userId],
  );
  return result.rowCount ? "ok" : "not_found";
}

export async function getPublishedResumePage(
  username: string,
  slug: string,
): Promise<PublishedResumePage | null> {
  const result = await getDb().query<PublicationRow>(
    `select
       p.id as page_id,
       pr.username,
       p.slug,
       pub.content,
       pub.theme_key,
       pub.theme_config,
       pub.seo,
       pub.is_indexable,
       pub.published_at
     from public.profiles pr
     join public.resume_pages p on p.user_id = pr.id
     join public.resume_page_publications pub on pub.page_id = p.id
     where pr.username = $1
       and p.slug = $2
       and p.state = 'active'
     limit 1`,
    [username, slug],
  );
  const row = result.rows[0];
  if (!row) return null;
  const themeKey: ThemeKey = isThemeKey(row.theme_key)
    ? row.theme_key
    : "clean-pro";
  const seoRaw =
    row.seo && typeof row.seo === "object" && !Array.isArray(row.seo)
      ? (row.seo as Record<string, unknown>)
      : {};
  return {
    pageId: row.page_id,
    username: row.username,
    slug: row.slug,
    content: normalizeResumeContent(row.content),
    themeKey,
    themeConfig: normalizeThemeConfig(themeKey, row.theme_config),
    seo: {
      title: typeof seoRaw.title === "string" ? seoRaw.title : undefined,
      description:
        typeof seoRaw.description === "string"
          ? seoRaw.description
          : undefined,
    },
    isIndexable: row.is_indexable,
    publishedAt: toIso(row.published_at),
  };
}
