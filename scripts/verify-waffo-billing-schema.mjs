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

const client = new pg.Client({
  connectionString: envLine.split("=").slice(1).join("=").trim(),
  ssl: { rejectUnauthorized: false },
});

try {
  await client.connect();
  const tables = await client.query(
    `select tablename, rowsecurity
     from pg_tables
     where schemaname = 'public'
       and tablename in ('waffo_subscriptions', 'waffo_webhook_events')
     order by tablename`,
  );
  const policies = await client.query(
    `select tablename, policyname
     from pg_policies
     where schemaname = 'public'
       and tablename = 'waffo_subscriptions'
     order by policyname`,
  );
  const grants = await client.query(
    `select
       has_table_privilege('authenticated', 'public.profiles', 'UPDATE') as profile_update,
       has_table_privilege('authenticated', 'public.waffo_subscriptions', 'SELECT') as subscription_select,
       has_table_privilege('authenticated', 'public.waffo_subscriptions', 'INSERT') as subscription_insert`,
  );
  console.log(
    "TABLES",
    tables.rows
      .map((row) => `${row.tablename}:rls=${row.rowsecurity}`)
      .join(","),
  );
  console.log(
    "POLICIES",
    policies.rows.map((row) => `${row.tablename}:${row.policyname}`).join(","),
  );
  console.log("PRIVILEGES", JSON.stringify(grants.rows[0]));
} catch (error) {
  console.error("VERIFY_FAILED", error?.code ?? error?.name ?? "unknown");
  process.exitCode = 1;
} finally {
  await client.end();
}
