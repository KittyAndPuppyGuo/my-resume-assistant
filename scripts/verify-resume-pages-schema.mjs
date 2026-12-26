import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));
const envText = await readFile(join(rootDir, ".env.local"), "utf8");
const envLine = envText
  .split(/\r?\n/)
  .find((line) => line.trim().startsWith("SUPABASE_DB_URL="));

if (!envLine) {
  console.error("SUPABASE_DB_URL not found in .env.local");
  process.exit(1);
}

const connectionString = envLine.split("=").slice(1).join("=").trim();
const client = new pg.Client({
  connectionString,
  ssl: { rejectUnauthorized: false },
});

try {
  await client.connect();
  const tables = await client.query(
    `select tablename, rowsecurity
     from pg_tables
     where schemaname = 'public'
       and tablename in ('resume_pages', 'resume_page_publications')
     order by tablename`,
  );
  const columns = await client.query(
    `select table_name, count(1)::int as column_count
     from information_schema.columns
     where table_schema = 'public'
       and table_name in ('resume_pages', 'resume_page_publications')
     group by table_name
     order by table_name`,
  );
  const policies = await client.query(
    `select tablename, policyname
     from pg_policies
     where schemaname = 'public'
       and tablename in ('resume_pages', 'resume_page_publications')
     order by tablename, policyname`,
  );
  console.log(
    "TABLES",
    tables.rows
      .map((row) => `${row.tablename}:rls=${row.rowsecurity}`)
      .join(","),
  );
  console.log(
    "COLUMNS",
    columns.rows
      .map((row) => `${row.table_name}=${row.column_count}`)
      .join(","),
  );
  console.log(
    "POLICIES",
    policies.rows
      .map((row) => `${row.tablename}:${row.policyname}`)
      .join(","),
  );
} catch (error) {
  console.error("VERIFY_FAILED", error?.code ?? error?.name ?? "unknown");
  process.exitCode = 1;
} finally {
  await client.end();
}
