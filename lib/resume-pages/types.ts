export const SECTION_KEYS = [
  "highlights",
  "strengths",
  "projects",
  "experiences",
  "skills",
  "education",
  "contact",
] as const;

export type SectionKey = (typeof SECTION_KEYS)[number];

export const SECTION_LABELS: Record<SectionKey, string> = {
  highlights: "核心亮点",
  strengths: "核心优势",
  projects: "项目经历",
  experiences: "工作经历",
  skills: "技能图谱",
  education: "教育背景",
  contact: "联系方式",
};

export type ThemeKey =
  | "clean-pro"
  | "product-home"
  | "creative-portfolio"
  | "enterprise-tech";

export type ContactKind =
  | "email"
  | "phone"
  | "wechat"
  | "website"
  | "github"
  | "linkedin"
  | "other";

export interface ResumePageBasics {
  fullName: string;
  headline: string;
  subheadline: string;
  location: string;
  status: string;
}

export interface ResumePageActions {
  primaryLabel: string;
  primaryUrl: string;
  secondaryLabel: string;
  secondaryUrl: string;
}

export interface ResumeHighlight {
  id: string;
  label: string;
  value: string;
  detail: string;
}

export interface ResumeStrength {
  id: string;
  title: string;
  description: string;
  evidence: string;
}

export interface ResumeExperience {
  id: string;
  company: string;
  role: string;
  period: string;
  location: string;
  summary: string;
  achievements: string[];
}

export interface ResumeProject {
  id: string;
  name: string;
  role: string;
  summary: string;
  highlights: string[];
  tech: string[];
  link: string;
}

export interface ResumeSkillGroup {
  id: string;
  category: string;
  items: string[];
}

export interface ResumeEducation {
  id: string;
  school: string;
  degree: string;
  period: string;
  details: string;
}

export interface ResumeContact {
  id: string;
  kind: ContactKind;
  label: string;
  value: string;
  href: string;
  isPublic: boolean;
}

export interface ResumePageContent {
  basics: ResumePageBasics;
  actions: ResumePageActions;
  about: string;
  highlights: ResumeHighlight[];
  strengths: ResumeStrength[];
  projects: ResumeProject[];
  experiences: ResumeExperience[];
  skills: ResumeSkillGroup[];
  education: ResumeEducation[];
  contacts: ResumeContact[];
  layout: {
    sectionOrder: SectionKey[];
    hiddenSections: SectionKey[];
  };
}

export interface ThemeConfig {
  accent: string;
  density: "compact" | "comfortable";
}

export interface ResumePageRecord {
  id: string;
  userId: string;
  title: string;
  slug: string;
  state: "active" | "archived";
  sourceKind: "pdf" | "analysis";
  sourceResumeId: string | null;
  sourceAnalysisId: string | null;
  content: ResumePageContent;
  schemaVersion: number;
  revision: number;
  themeKey: ThemeKey;
  themeConfig: ThemeConfig;
  generationStatus: "idle" | "generating" | "succeeded" | "failed";
  generationError: string | null;
  lastGeneratedAt: string | null;
  createdAt: string;
  updatedAt: string;
  publication: {
    sourceRevision: number;
    publishedAt: string;
    isIndexable: boolean;
  } | null;
}

export interface ResumePageDraft {
  title: string;
  slug: string;
  content: ResumePageContent;
  themeKey: ThemeKey;
  themeConfig: ThemeConfig;
}

export interface PublishedResumePage {
  pageId: string;
  username: string;
  slug: string;
  content: ResumePageContent;
  themeKey: ThemeKey;
  themeConfig: ThemeConfig;
  seo: {
    title?: string;
    description?: string;
  };
  isIndexable: boolean;
  publishedAt: string;
}

const CONTACT_KINDS: ContactKind[] = [
  "email",
  "phone",
  "wechat",
  "website",
  "github",
  "linkedin",
  "other",
];

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown, maxLength: number): string {
  return typeof value === "string"
    ? value.replace(/\u0000/g, "").trim().slice(0, maxLength)
    : "";
}

function stringList(value: unknown, maxItems: number, maxLength: number) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => text(item, maxLength))
    .filter(Boolean)
    .slice(0, maxItems);
}

function itemId(prefix: string, value: unknown, index: number) {
  const candidate = text(value, 80);
  return candidate && /^[a-zA-Z0-9_-]+$/.test(candidate)
    ? candidate
    : `${prefix}-${index + 1}`;
}

function recordList(
  value: unknown,
  limit: number,
): Array<Record<string, unknown>> {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, limit)
    .map((item) => asRecord(item))
    .filter((item) => Object.keys(item).length > 0);
}

export function sanitizePublicUrl(value: unknown): string {
  const url = text(value, 2000);
  if (!url || /[\u0000-\u001f\u007f]/.test(url)) return "";
  if (/^(https?:\/\/|mailto:|tel:)/i.test(url)) return url;
  return "";
}

export function createEmptyResumeContent(fullName = ""): ResumePageContent {
  return {
    basics: {
      fullName: text(fullName, 80),
      headline: "",
      subheadline: "",
      location: "",
      status: "",
    },
    actions: {
      primaryLabel: "",
      primaryUrl: "",
      secondaryLabel: "",
      secondaryUrl: "",
    },
    about: "",
    highlights: [],
    strengths: [],
    projects: [],
    experiences: [],
    skills: [],
    education: [],
    contacts: [],
    layout: {
      sectionOrder: [...SECTION_KEYS],
      hiddenSections: [],
    },
  };
}

export function normalizeResumeContent(input: unknown): ResumePageContent {
  const raw = asRecord(input);
  const basicsRaw = asRecord(raw.basics);
  const actionsRaw = asRecord(raw.actions);
  const layoutRaw = asRecord(raw.layout);

  const requestedOrder = Array.isArray(layoutRaw.sectionOrder)
    ? layoutRaw.sectionOrder.filter((item): item is SectionKey =>
        SECTION_KEYS.includes(item as SectionKey),
      )
    : [];
  const sectionOrder = Array.from(
    new Set([...requestedOrder, ...SECTION_KEYS]),
  );
  const hiddenSections = Array.isArray(layoutRaw.hiddenSections)
    ? layoutRaw.hiddenSections.filter((item): item is SectionKey =>
        SECTION_KEYS.includes(item as SectionKey),
      )
    : [];

  const highlights = recordList(raw.highlights, 8)
    .map((item, index) => ({
      id: itemId("highlight", item.id, index),
      label: text(item.label, 30),
      value: text(item.value, 40),
      detail: text(item.detail, 120),
    }))
    .filter((item) => item.label || item.value || item.detail);

  const strengths = recordList(raw.strengths, 8)
    .map((item, index) => ({
      id: itemId("strength", item.id, index),
      title: text(item.title, 60),
      description: text(item.description, 260),
      evidence: text(item.evidence, 180),
    }))
    .filter((item) => item.title || item.description || item.evidence);

  const projects = recordList(raw.projects, 12)
    .map((item, index) => ({
      id: itemId("project", item.id, index),
      name: text(item.name, 100),
      role: text(item.role, 80),
      summary: text(item.summary, 500),
      highlights: stringList(item.highlights, 8, 200),
      tech: stringList(item.tech, 16, 40),
      link: sanitizePublicUrl(item.link),
    }))
    .filter((item) => item.name || item.summary);

  const experiences = recordList(raw.experiences, 16)
    .map((item, index) => ({
      id: itemId("experience", item.id, index),
      company: text(item.company, 100),
      role: text(item.role, 100),
      period: text(item.period, 60),
      location: text(item.location, 60),
      summary: text(item.summary, 400),
      achievements: stringList(item.achievements, 10, 240),
    }))
    .filter((item) => item.company || item.role || item.summary);

  const skills = recordList(raw.skills, 12)
    .map((item, index) => ({
      id: itemId("skill", item.id, index),
      category: text(item.category, 60),
      items: stringList(item.items, 30, 50),
    }))
    .filter((item) => item.category || item.items.length > 0);

  const education = recordList(raw.education, 10)
    .map((item, index) => ({
      id: itemId("education", item.id, index),
      school: text(item.school, 120),
      degree: text(item.degree, 100),
      period: text(item.period, 60),
      details: text(item.details, 240),
    }))
    .filter((item) => item.school || item.degree);

  const contacts = recordList(raw.contacts, 12)
    .map((item, index) => {
      const kind = CONTACT_KINDS.includes(item.kind as ContactKind)
        ? (item.kind as ContactKind)
        : "other";
      return {
        id: itemId("contact", item.id, index),
        kind,
        label: text(item.label, 40) || CONTACT_KINDS_LABEL[kind],
        value: text(item.value, 160),
        href: sanitizePublicUrl(item.href),
        isPublic: item.isPublic === true,
      };
    })
    .filter((item) => item.value);

  return {
    basics: {
      fullName: text(basicsRaw.fullName, 80),
      headline: text(basicsRaw.headline, 120),
      subheadline: text(basicsRaw.subheadline, 240),
      location: text(basicsRaw.location, 80),
      status: text(basicsRaw.status, 60),
    },
    actions: {
      primaryLabel: text(actionsRaw.primaryLabel, 40),
      primaryUrl: sanitizePublicUrl(actionsRaw.primaryUrl),
      secondaryLabel: text(actionsRaw.secondaryLabel, 40),
      secondaryUrl: sanitizePublicUrl(actionsRaw.secondaryUrl),
    },
    about: text(raw.about, 2000),
    highlights,
    strengths,
    projects,
    experiences,
    skills,
    education,
    contacts,
    layout: {
      sectionOrder,
      hiddenSections: Array.from(new Set(hiddenSections)),
    },
  };
}

export const CONTACT_KINDS_LABEL: Record<ContactKind, string> = {
  email: "邮箱",
  phone: "电话",
  wechat: "微信",
  website: "个人网站",
  github: "GitHub",
  linkedin: "LinkedIn",
  other: "其他",
};

export function contactHref(contact: ResumeContact): string {
  if (contact.href) return sanitizePublicUrl(contact.href);
  if (contact.kind === "email" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.value)) {
    return `mailto:${contact.value}`;
  }
  if (contact.kind === "phone") {
    const phone = contact.value.replace(/[^\d+]/g, "");
    return phone ? `tel:${phone}` : "";
  }
  if (contact.kind === "website" || contact.kind === "github" || contact.kind === "linkedin") {
    return sanitizePublicUrl(contact.value);
  }
  return "";
}

export function createPublicContent(content: ResumePageContent): ResumePageContent {
  const normalized = normalizeResumeContent(content);
  return {
    ...normalized,
    actions: {
      ...normalized.actions,
      primaryUrl: sanitizePublicUrl(normalized.actions.primaryUrl),
      secondaryUrl: sanitizePublicUrl(normalized.actions.secondaryUrl),
    },
    contacts: normalized.contacts
      .filter((contact) => contact.isPublic)
      .map((contact) => ({
        ...contact,
        href: contact.href ? sanitizePublicUrl(contact.href) : "",
      })),
  };
}

export function getInitials(fullName: string): string {
  const name = fullName.trim();
  if (!name) return "ME";
  const words = name.split(/\s+/).filter(Boolean);
  if (words.length > 1) {
    return words
      .slice(0, 2)
      .map((word) => word[0])
      .join("")
      .toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}
