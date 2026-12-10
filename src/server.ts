import { buildApp } from "./app.ts";
import { loadConfig } from "./config.ts";
import { createPool, poolDatabase } from "./db/pool.ts";

const config = loadConfig();
const pool = createPool(config.mysql);
const app = buildApp({ db: poolDatabase(pool) }, { logger: true });

const shutdown = async () => {
  await app.close();
  await pool.end();
};
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);

// 0.0.0.0 so the app is reachable inside its container (D-012); locally it is plain localhost.
await app.listen({ port: config.port, host: "0.0.0.0" });
