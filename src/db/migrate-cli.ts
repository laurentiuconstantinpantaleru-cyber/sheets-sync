import { SystemClock } from "../clock.ts";
import { loadConfig } from "../config.ts";
import { migrate } from "./migrate.ts";

const applied = await migrate(loadConfig().mysql, "migrations", new SystemClock());
console.log(applied.length === 0 ? "No new migrations." : `Applied: ${applied.join(", ")}`);
