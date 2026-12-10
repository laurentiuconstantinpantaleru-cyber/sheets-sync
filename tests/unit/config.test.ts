import { describe, expect, it } from "vitest";
import { ConfigError, loadConfig } from "../../src/config.ts";

const complete = {
  PORT: "3000",
  MYSQL_HOST: "127.0.0.1",
  MYSQL_PORT: "3306",
  MYSQL_DATABASE: "sheets_sync",
  MYSQL_USER: "app",
  MYSQL_PASSWORD: "s3cret-value",
};

describe("loadConfig", () => {
  it("returns a typed config when every variable is present", () => {
    expect(loadConfig(complete)).toEqual({
      port: 3000,
      mysql: {
        host: "127.0.0.1",
        port: 3306,
        database: "sheets_sync",
        user: "app",
        password: "s3cret-value",
      },
    });
  });

  it("names every missing variable and never prints a value", () => {
    const env: Record<string, string | undefined> = { ...complete };
    delete env.MYSQL_HOST;
    env.MYSQL_USER = "";
    let error: unknown;
    try {
      loadConfig(env);
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(ConfigError);
    const message = (error as Error).message;
    expect(message).toContain("MYSQL_HOST");
    expect(message).toContain("MYSQL_USER");
    expect(message).not.toContain("s3cret-value");
    expect(message).not.toContain("sheets_sync");
  });

  it.each(["abc", "0", "70000", "30.5"])("rejects PORT=%s without echoing it", (value) => {
    expect(() => loadConfig({ ...complete, PORT: value })).toThrow(ConfigError);
    try {
      loadConfig({ ...complete, PORT: value });
    } catch (e) {
      expect((e as Error).message).toContain("PORT");
      expect((e as Error).message).not.toContain(value);
    }
  });

  it("rejects an invalid MYSQL_PORT", () => {
    expect(() => loadConfig({ ...complete, MYSQL_PORT: "x" })).toThrow(/MYSQL_PORT/);
  });

  it("does not require the Google variables yet (D-020)", () => {
    expect(() => loadConfig(complete)).not.toThrow();
  });
});

describe("loadGoogleConfig (D-016)", () => {
  it("returns both Google variables", async () => {
    const { loadGoogleConfig } = await import("../../src/config.ts");
    expect(loadGoogleConfig({ GOOGLE_APPLICATION_CREDENTIALS: "/secrets/key.json", GOOGLE_SHEET_ID: "abc123" })).toEqual({
      credentialsPath: "/secrets/key.json",
      sheetId: "abc123",
    });
  });

  it("names a missing variable without printing any value", async () => {
    const { loadGoogleConfig } = await import("../../src/config.ts");
    expect(() => loadGoogleConfig({ GOOGLE_APPLICATION_CREDENTIALS: "/secrets/key.json" })).toThrow(/GOOGLE_SHEET_ID/);
    try {
      loadGoogleConfig({ GOOGLE_APPLICATION_CREDENTIALS: "/secrets/key.json" });
    } catch (e) {
      expect((e as Error).message).not.toContain("/secrets/key.json");
    }
  });
});
