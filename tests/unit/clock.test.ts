import { afterEach, describe, expect, it, vi } from "vitest";
import { FakeClock, SystemClock } from "../../src/clock.ts";

describe("FakeClock", () => {
  afterEach(() => vi.useRealTimers());

  it("starts at the given time", () => {
    const clock = new FakeClock(new Date("2026-12-10T10:00:00Z"));
    expect(clock.now().toISOString()).toBe("2026-12-10T10:00:00.000Z");
  });

  it("moves forward with advance()", () => {
    const clock = new FakeClock(new Date("2026-12-10T10:00:00Z"));
    clock.advance(5 * 60_000);
    expect(clock.now().toISOString()).toBe("2026-12-10T10:05:00.000Z");
  });

  it("jumps to a time with set()", () => {
    const clock = new FakeClock(new Date("2026-12-10T10:00:00Z"));
    clock.set(new Date("2027-01-01T00:00:00Z"));
    expect(clock.now().toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });

  it("never reads the real time", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2030-01-01T00:00:00Z"));
    const clock = new FakeClock(new Date("2026-12-10T10:00:00Z"));
    expect(clock.now().toISOString()).toBe("2026-12-10T10:00:00.000Z");
  });

  it("returns a copy, so callers cannot move the clock", () => {
    const clock = new FakeClock(new Date("2026-12-10T10:00:00Z"));
    clock.now().setUTCFullYear(2000);
    expect(clock.now().toISOString()).toBe("2026-12-10T10:00:00.000Z");
  });
});

describe("SystemClock", () => {
  afterEach(() => vi.useRealTimers());

  it("returns the current time", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-10T12:00:00Z"));
    expect(new SystemClock().now().toISOString()).toBe("2026-12-10T12:00:00.000Z");
  });
});
