import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import postgres from "postgres";

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is required to run migrations.");
  }
  const sql = postgres(connectionString, { max: 1, connect_timeout: 15 });
  try {
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS _saloonos_migrations (
        filename varchar(255) PRIMARY KEY,
        checksum varchar(64) NOT NULL,
        applied_at timestamptz NOT NULL DEFAULT now()
      );
    `);

    const migrationsDir = path.join(process.cwd(), "db", "migrations");
    const entries = await fs.readdir(migrationsDir);
    const files = entries.filter((f) => f.endsWith(".sql")).sort();

    for (const file of files) {
      const fullPath = path.join(migrationsDir, file);
      const content = await fs.readFile(fullPath, "utf8");
      const checksum = createHash("sha256").update(content).digest("hex");

      const existing = await sql`SELECT checksum FROM _saloonos_migrations WHERE filename = ${file} LIMIT 1`;
      if (existing.length > 0) {
        if (existing[0].checksum !== checksum) {
          console.warn(`[migrate] Warning: ${file} was already applied with a different checksum; skipping to preserve data.`);
        }
        continue;
      }

      console.log(`[migrate] Applying ${file}...`);
      await sql.begin(async (tx) => {
        await tx.unsafe(content);
        await tx`INSERT INTO _saloonos_migrations (filename, checksum) VALUES (${file}, ${checksum})`;
      });
      console.log(`[migrate] Applied ${file}.`);
    }

    console.log("[migrate] All migrations are up to date.");
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error("[migrate] Migration failed:", err);
  process.exit(1);
});
