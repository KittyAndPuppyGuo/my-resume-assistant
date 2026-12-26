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

function maskEmail(email) {
  const [name, domain] = String(email).split("@");
  if (!name || !domain) return "<invalid>";
  return `${name.slice(0, 2)}***@${domain}`;
}

try {
  await client.connect();
  const { rows } = await client.query(
    `select
       email,
       created_at,
       email_confirmed_at,
       last_sign_in_at
     from auth.users
     order by created_at desc
     limit 5`,
  );

  console.log(
    rows
      .map(
        (row) =>
          `${maskEmail(row.email)} | created=${row.created_at?.toISOString()} | confirmed=${row.email_confirmed_at ? "yes" : "no"} | last_sign_in=${row.last_sign_in_at ? row.last_sign_in_at.toISOString() : "none"}`,
      )
      .join("\n"),
  );
} finally {
  await client.end();
}
