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
