import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";

const connectionString = process.env.DATABASE_URL;
if (!connectionString && process.env.NODE_ENV === "production") throw new Error("DATABASE_URL is required in production.");
const client = postgres(connectionString ?? "postgres://postgres:postgres@localhost:5432/saloonos", { max: 10, idle_timeout: 20, connect_timeout: 10, prepare: false });
export const db = drizzle(client);