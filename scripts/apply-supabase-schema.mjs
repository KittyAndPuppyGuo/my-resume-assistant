import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));

function sanitize(message, secret) {
  return String(message)
    .replaceAll(secret, "postgresql://<redacted>")
    .replace(/postgresql:\/\/[^@\s]+@/g, "postgresql://<redacted>@");
}

const envText = await readFile(join(rootDir, ".env.local"), "utf8");
const envLine = envText
  .split(/\r?\n/)
  .find((line) => line.trim().startsWith("SUPABASE_DB_URL="));

if (!envLine) {
  console.error("SUPABASE_DB_URL not found in .env.local");
  process.exit(1);
}

const connectionString = envLine.split("=").slice(1).join("=").trim();
if (!connectionString) {
  console.error("SUPABASE_DB_URL is empty");
  process.exit(1);
}

const sql = await readFile(join(rootDir, "supabase", "init_tables.sql"), "utf8");
const resumePagesSql = await readFile(
  join(rootDir, "supabase", "resume_pages_migration.sql"),
  "utf8",
);
const waffoBillingSql = await readFile(
  join(rootDir, "supabase", "waffo_billing_migration.sql"),
  "utf8",
);
const client = new pg.Client({
  connectionString,
  ssl: { rejectUnauthorized: false },
});

try {
  await client.connect();
  await client.query(sql);
  await client.query(resumePagesSql);
  await client.query(waffoBillingSql);

  const tables = await client.query(
    `select tablename
     from pg_tables
     where schemaname = 'public'
       and tablename in (
         'profiles', 'resumes', 'jobs', 'analyses', 'usage_events',
         'resume_pages', 'resume_page_publications',
         'waffo_subscriptions', 'waffo_webhook_events'
       )
     order by tablename`,
  );

  const policies = await client.query(
    `select tablename, policyname
     from pg_policies
     where schemaname = 'public'
       and tablename in (
         'profiles', 'resumes', 'jobs', 'analyses', 'usage_events',
         'resume_pages', 'resume_page_publications',
         'waffo_subscriptions', 'waffo_webhook_events'
       )
     order by tablename, policyname`,
  );

  console.log(
    "TABLES_CREATED",
    tables.rows.map((row) => row.tablename).join(","),
  );
  console.log(
    "POLICIES",
    policies.rows
      .map((row) => `${row.tablename}:${row.policyname}`)
      .join(","),
  );
} catch (error) {
  console.error(sanitize(error?.message ?? error, connectionString));
  process.exitCode = 1;
} finally {
  await client.end();
}
