import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));
const sqlPath = process.argv[2];

if (!sqlPath) {
  console.error("Usage: node scripts/run-supabase-sql.mjs <sql-file>");
  process.exit(1);
}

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

const sql = await readFile(join(rootDir, sqlPath), "utf8");
const client = new pg.Client({
  connectionString,
  ssl: { rejectUnauthorized: false },
});

try {
  await client.connect();
  await client.query(sql);
  console.log("SQL_EXECUTED", sqlPath);
} catch (error) {
  console.error(sanitize(error?.message ?? error, connectionString));
  process.exitCode = 1;
} finally {
  await client.end();
}
