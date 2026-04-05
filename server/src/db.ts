import { Pool } from "pg";

const requiredEnv = ["DB_HOST", "DB_PORT", "DB_USER", "DB_PASSWORD", "DB_NAME"] as const;
const hasPlainPassword = Boolean(process.env.DB_PASSWORD);
const hasB64Password = Boolean(process.env.DB_PASSWORD_B64);

const missing = requiredEnv.filter((key) => {
  if (key !== "DB_PASSWORD") {
    return !process.env[key];
  }
  return !hasPlainPassword && !hasB64Password;
});

if (missing.length > 0) {
  throw new Error(`Missing required database env vars: ${missing.join(", ")}`);
}

const host = (process.env.DB_HOST as string).trim();
const port = Number((process.env.DB_PORT as string).trim());
const user = (process.env.DB_USER as string).trim();
const password = hasB64Password
  ? Buffer.from(process.env.DB_PASSWORD_B64 as string, "base64").toString("utf8")
  : (process.env.DB_PASSWORD as string).trim();
const database = (process.env.DB_NAME as string).trim();
const useSsl = process.env.DB_SSL
  ? process.env.DB_SSL.toLowerCase() === "true"
  : host.includes("rds.amazonaws.com");
const connectTimeoutMs = Number(process.env.DB_CONNECT_TIMEOUT_MS || 10000);

console.log(
  `DB config resolved: host=${host} port=${port} user=${user} db=${database} ssl=${useSsl} passwordLength=${password.length} connectTimeoutMs=${connectTimeoutMs}`,
);

const pool = new Pool({
  host,
  port,
  user,
  password,
  database,
  ssl: useSsl ? { rejectUnauthorized: false } : false,
  connectionTimeoutMillis: connectTimeoutMs,
  keepAlive: true,
});

console.log(
  `Connecting to database: ${pool.options.database} on ${pool.options.host}:${pool.options.port} as ${pool.options.user}`,
);

pool.on("error", (err) => {
  console.error("Unexpected PostgreSQL pool error:", err);
});

export default pool;
