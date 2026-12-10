import { afterAll, beforeAll, expect, it } from "vitest";
import type mysql from "mysql2/promise";
import { buildApp } from "../../src/app.ts";
import { poolDatabase } from "../../src/db/pool.ts";
import { connectTestPool } from "./test-db.ts";

let pool: mysql.Pool;
beforeAll(async () => {
  pool = await connectTestPool();
});
afterAll(async () => {
  await pool?.end();
});

it("GET /health answers 200 with a real MySQL", async () => {
  const app = buildApp({ db: poolDatabase(pool) });
  const res = await app.inject({ method: "GET", url: "/health" });
  await app.close();
  expect(res.statusCode).toBe(200);
  expect(res.json()).toEqual({ status: "ok" });
});
