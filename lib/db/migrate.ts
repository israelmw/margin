import { config } from "dotenv";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

config({ path: ".env.local" });

const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
if (!url) throw new Error("DATABASE_URL is not configured");

const sql = postgres(url, { max: 1, prepare: false });
const db = drizzle(sql);

await migrate(db, { migrationsFolder: "./lib/db/migrations" });
await sql.end();
console.log("Migrations applied");