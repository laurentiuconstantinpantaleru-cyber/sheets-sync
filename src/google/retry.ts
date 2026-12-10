/** Retries for Google API calls (D-027). */
export interface RetryOptions {
  sleep: (ms: number) => Promise<void>;
  /** Returns a number in [0, 1): the jitter. */
  random?: () => number;
  maxAttempts?: number;
  baseMs?: number;
  maxMs?: number;
}

const RETRY_STATUSES = new Set([429, 500, 502, 503, 504]);
const RETRY_CODES = new Set(["ECONNRESET", "ETIMEDOUT", "EAI_AGAIN", "ECONNREFUSED", "EPIPE"]);

export async function withRetry<T>(fn: () => Promise<T>, options: RetryOptions): Promise<T> {
  const { sleep, random = Math.random, maxAttempts = 6, baseMs = 1000, maxMs = 32_000 } = options;
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (attempt >= maxAttempts || !isRetryable(error)) throw error;
      const backoff = Math.min(maxMs, baseMs * 2 ** (attempt - 1));
      await sleep(retryAfterMs(error) ?? Math.round(backoff * (0.5 + random() / 2)));
    }
  }
}

interface MaybeHttpError {
  status?: unknown;
  code?: unknown;
  response?: { status?: unknown; headers?: unknown };
}

function statusOf(error: unknown): number | undefined {
  const e = error as MaybeHttpError | null;
  const status = e?.status ?? e?.response?.status;
  return typeof status === "number" ? status : undefined;
}

function isRetryable(error: unknown): boolean {
  const status = statusOf(error);
  if (status !== undefined) return RETRY_STATUSES.has(status);
  const code = (error as MaybeHttpError | null)?.code;
  return typeof code === "string" && RETRY_CODES.has(code);
}

/** `Retry-After` in seconds, as milliseconds; undefined when absent or not a number of seconds. */
function retryAfterMs(error: unknown): number | undefined {
  const headers = (error as MaybeHttpError | null)?.response?.headers;
  let value: unknown;
  if (headers instanceof Headers) value = headers.get("retry-after");
  else if (headers !== null && typeof headers === "object") value = (headers as Record<string, unknown>)["retry-after"];
  if (typeof value !== "string" || !/^\d+$/.test(value.trim())) return undefined;
  return Number(value) * 1000;
}
