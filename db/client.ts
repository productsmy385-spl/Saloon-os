import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";

const connectionString = process.env.DATABASE_URL;
const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";

if (!connectionString && process.env.NODE_ENV === "production" && !isBuildPhase) {
  console.warn("[db] DATABASE_URL is not set; database queries will fail until configured.");
}

const client = postgres(
  connectionString ?? "postgres://postgres:postgres@localhost:5432/saloonos",
  { max: 10, idle_timeout: 20, connect_timeout: 10, prepare: false }
);

export const db = drizzle(client);
