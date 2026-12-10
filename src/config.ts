/** Configuration read once at startup (D-016, D-020). Messages name variables, never values. */
export interface Config {
  port: number;
  mysql: MysqlConfig;
}

export interface MysqlConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
}

export class ConfigError extends Error {
  override name = "ConfigError";
}

type Env = Record<string, string | undefined>;

export function loadConfig(env: Env = process.env): Config {
  const problems: string[] = [];

  const text = (name: string): string => {
    const value = env[name];
    if (value === undefined || value === "") {
      problems.push(`${name} is missing`);
      return "";
    }
    return value;
  };

  const port = (name: string): number => {
    const value = text(name);
    if (value === "") return 0;
    const n = Number(value);
    if (!/^\d+$/.test(value) || n < 1 || n > 65535) {
      problems.push(`${name} must be a whole number between 1 and 65535`);
    }
    return n;
  };

  const config: Config = {
    port: port("PORT"),
    mysql: {
      host: text("MYSQL_HOST"),
      port: port("MYSQL_PORT"),
      database: text("MYSQL_DATABASE"),
      user: text("MYSQL_USER"),
      password: text("MYSQL_PASSWORD"),
    },
  };

  if (problems.length > 0) {
    throw new ConfigError(`Invalid configuration: ${problems.join("; ")}`);
  }
  return config;
}

export interface GoogleConfig {
  /** Path to the service account's JSON key, outside the repo (D-005, D-016). */
  credentialsPath: string;
  sheetId: string;
}

/** The Google variables (D-016): required only where the app talks to Google (D-020). */
export function loadGoogleConfig(env: Env = process.env): GoogleConfig {
  const missing = ["GOOGLE_APPLICATION_CREDENTIALS", "GOOGLE_SHEET_ID"].filter(
    (name) => env[name] === undefined || env[name] === "",
  );
  if (missing.length > 0) {
    throw new ConfigError(`Invalid configuration: ${missing.map((name) => `${name} is missing`).join("; ")}`);
  }
  return { credentialsPath: env.GOOGLE_APPLICATION_CREDENTIALS!, sheetId: env.GOOGLE_SHEET_ID! };
}
