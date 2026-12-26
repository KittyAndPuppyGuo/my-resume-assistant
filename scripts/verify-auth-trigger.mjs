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
  const trigger = await client.query(
    `select tgname
     from pg_trigger
     where tgname = 'on_auth_user_created'`,
  );
  const fn = await client.query(
    `select n.nspname, p.proname
     from pg_proc p
     join pg_namespace n on n.oid = p.pronamespace
     where p.proname = 'handle_new_user' and n.nspname = 'private'`,
  );

  console.log(
    "TRIGGER",
    trigger.rows.map((row) => row.tgname).join(","),
  );
  console.log(
    "FUNCTION",
    fn.rows.map((row) => `${row.nspname}.${row.proname}`).join(","),
  );
} finally {
  await client.end();
}
