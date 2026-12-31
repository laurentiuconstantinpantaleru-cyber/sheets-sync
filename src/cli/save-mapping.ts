// Saves a Tab's Column mapping from a reviewed JSON file (D-031): npm run mapping:save -- mappings/<file>.json
// The file: { "tab": "<Tab>", "columns": { "<header in the Sheet>": "<field>" } }
import { readFile } from "node:fs/promises";
import { SystemClock } from "../clock.ts";
import { loadConfig } from "../config.ts";
import { createPool } from "../db/pool.ts";
import { saveMapping, type ColumnMapping } from "../sync/mapping.ts";

const file = process.argv[2];
if (file === undefined) {
  console.error("Usage: npm run mapping:save -- mappings/<file>.json");
  process.exit(2);
}

let mapping: ColumnMapping;
try {
  mapping = JSON.parse(await readFile(file, "utf8")) as ColumnMapping;
} catch (error) {
  console.error(`${file}: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(2);
}
if (typeof mapping?.tab !== "string" || typeof mapping.columns !== "object" || mapping.columns === null) {
  console.error(`${file}: expected { "tab": "...", "columns": { "header": "field" } }.`);
  process.exit(2);
}

const pool = createPool(loadConfig().mysql);
try {
  await saveMapping(pool, mapping, new SystemClock());
  console.log(`Saved the mapping of "${mapping.tab}": ${Object.keys(mapping.columns).length} column(s).`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
} finally {
  await pool.end();
}
