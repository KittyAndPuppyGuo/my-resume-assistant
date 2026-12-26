import { Pool } from "pg";

const connectionString = process.env.SUPABASE_DB_URL;

let pool: Pool | null = null;

export function getDb() {
  if (!connectionString) {
    throw new Error("SUPABASE_DB_URL is not configured");
  }

  if (!pool) {
    pool = new Pool({
      connectionString,
      ssl: { rejectUnauthorized: false },
      max: 5,
    });
  }

  return pool;
}
