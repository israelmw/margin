import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "./schema";

const connectionString = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not configured");
}

const globalForDb = globalThis as unknown as {
  __marginSql?: ReturnType<typeof postgres>;
};

export const sql = globalForDb.__marginSql ?? postgres(connectionString, { prepare: false, max: 5 });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__marginSql = sql;
}

export const db = drizzle(sql, { schema });
export { schema };
export type Db = typeof db;