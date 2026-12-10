import mysql from "mysql2/promise";
import type { Database } from "../app.ts";
import type { MysqlConfig } from "../config.ts";

/** The app's pool: parameterized queries only, one statement per query (D-015). */
export function createPool(config: MysqlConfig): mysql.Pool {
  return mysql.createPool({
    host: config.host,
    port: config.port,
    database: config.database,
    user: config.user,
    password: config.password,
    // max_connections is 20 on the server (D-012).
    connectionLimit: 5,
    timezone: "Z",
    charset: "utf8mb4",
    // D-024: MySQL is reached only on 127.0.0.1 or the internal Docker network.
    allowPublicKeyRetrieval: true,
  });
}

export function poolDatabase(pool: mysql.Pool): Database {
  return {
    ping: async () => {
      await pool.query("SELECT 1");
    },
  };
}
