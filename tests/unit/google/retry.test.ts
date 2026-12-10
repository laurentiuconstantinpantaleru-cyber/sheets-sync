import { describe, expect, it } from "vitest";
import { withRetry } from "../../../src/google/retry.ts";

const httpError = (status: number, retryAfter?: string) =>
  Object.assign(new Error(`HTTP ${status}`), {
    status,
    response: { status, headers: new Headers(retryAfter === undefined ? {} : { "retry-after": retryAfter }) },
  });

function setup() {
  const pauses: number[] = [];
  return { pauses, options: { sleep: async (ms: number) => void pauses.push(ms), random: () => 1 } };
}

/** fn fails with the given errors in order, then returns "ok". */
function failing(...errors: unknown[]) {
  let calls = 0;
  const fn = async () => {
    calls++;
    const error = errors.shift();
    if (error !== undefined) throw error;
    return "ok";
  };
  return { fn, calls: () => calls };
}

describe("withRetry (D-027)", () => {
  it("retries 429 with growing pauses, then succeeds", async () => {
    const { pauses, options } = setup();
    const f = failing(httpError(429), httpError(429), httpError(429));
    expect(await withRetry(f.fn, options)).toBe("ok");
    expect(f.calls()).toBe(4);
    expect(pauses).toEqual([1000, 2000, 4000]);
  });

  it("adds jitter: the pause is between half and all of the backoff", async () => {
    const pauses: number[] = [];
    await withRetry(failing(httpError(503)).fn, { sleep: async (ms) => void pauses.push(ms), random: () => 0 });
    expect(pauses).toEqual([500]);
  });

  it("caps the pause at 32 s", async () => {
    const { pauses, options } = setup();
    await withRetry(failing(...Array.from({ length: 5 }, () => httpError(500))).fn, options);
    expect(pauses).toEqual([1000, 2000, 4000, 8000, 16000]);
    const capped = setup();
    await withRetry(failing(...Array.from({ length: 5 }, () => httpError(500))).fn, { ...capped.options, baseMs: 10_000 });
    expect(capped.pauses).toEqual([10_000, 20_000, 32_000, 32_000, 32_000]);
  });

  it("honours Retry-After in seconds", async () => {
    const { pauses, options } = setup();
    await withRetry(failing(httpError(429, "7")).fn, options);
    expect(pauses).toEqual([7000]);
  });

  it.each([500, 502, 503, 504])("retries %i", async (status) => {
    const f = failing(httpError(status));
    expect(await withRetry(f.fn, setup().options)).toBe("ok");
  });

  it.each(["ECONNRESET", "ETIMEDOUT", "EAI_AGAIN", "ECONNREFUSED"])("retries the network error %s", async (code) => {
    const f = failing(Object.assign(new Error(code), { code }));
    expect(await withRetry(f.fn, setup().options)).toBe("ok");
  });

  it.each([400, 403, 404])("does not retry %i", async (status) => {
    const f = failing(httpError(status));
    await expect(withRetry(f.fn, setup().options)).rejects.toThrow(`HTTP ${status}`);
    expect(f.calls()).toBe(1);
  });

  it("gives up after 6 attempts with the original error", async () => {
    const f = failing(...Array.from({ length: 10 }, () => httpError(429)));
    await expect(withRetry(f.fn, setup().options)).rejects.toThrow("HTTP 429");
    expect(f.calls()).toBe(6);
  });

  it("reads the status from response.status when the error has no status", async () => {
    const error = Object.assign(new Error("quota"), { response: { status: 429, headers: new Headers() } });
    expect(await withRetry(failing(error).fn, setup().options)).toBe("ok");
  });
});
