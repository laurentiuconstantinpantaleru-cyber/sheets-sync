import { afterEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../../src/app.ts";

let app: FastifyInstance | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
});

describe("GET /health (D-022)", () => {
  it("answers 200 when the Database answers", async () => {
    app = buildApp({ db: { ping: async () => {} } });
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: "ok" });
  });

  it("answers 503 without the error's message when the Database is unreachable", async () => {
    app = buildApp({
      db: {
        ping: async () => {
          throw new Error("connect ECONNREFUSED 10.0.0.5:3306 user=app");
        },
      },
    });
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(503);
    expect(res.json()).toEqual({ status: "error" });
    expect(res.body).not.toContain("ECONNREFUSED");
  });
});
