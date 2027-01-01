import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL must be set before running database migrations");
}

const pool = new Pool({
  connectionString,
  max: 1,
  ...(process.env.DATABASE_SSL === "true" ? { ssl: { rejectUnauthorized: true } } : {}),
});

const migrationName = "0001_core.sql";
const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = resolve(here, "../migrations", migrationName);

try {
  const client = await pool.connect();
  try {
    await client.query("SELECT pg_advisory_lock(hashtext('alpha-ai-schema-migrations'))");
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    const existing = await client.query(
      "SELECT name FROM schema_migrations WHERE name = $1",
      [migrationName],
    );

    if (existing.rowCount) {
      process.stdout.write(`Migration already applied: ${migrationName}\\n`);
    } else {
      const sql = await readFile(migrationPath, "utf8");
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [migrationName]);
        await client.query("COMMIT");
        process.stdout.write(`Applied migration: ${migrationName}\\n`);
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    }
    await client.query("SELECT pg_advisory_unlock(hashtext('alpha-ai-schema-migrations'))");
  } finally {
    client.release();
  }
} finally {
  await pool.end();
}
