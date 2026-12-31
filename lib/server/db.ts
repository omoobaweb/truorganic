import { Pool } from "pg";
declare global { var truorganicPool: Pool | undefined; }
export function getPool(): Pool {
 if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not configured.");
 if (!globalThis.truorganicPool) {
  globalThis.truorganicPool = new Pool({
   connectionString: process.env.DATABASE_URL,
   ssl: process.env.DATABASE_SSL === "false" ? false : { rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "false" },
   max: 5, idleTimeoutMillis: 10000, connectionTimeoutMillis: 8000, query_timeout: 15000, statement_timeout: 12000, application_name: "truorganic-marketplace"
  });
  globalThis.truorganicPool.on("error", error => console.error("Unexpected PostgreSQL pool error", error));
 }
 return globalThis.truorganicPool;
}
