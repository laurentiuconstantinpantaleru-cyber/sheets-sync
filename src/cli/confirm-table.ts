// Confirms where a Tab's table ends, counted in gaps of empty rows (D-028).
// Usage: npm run table:confirm -- "<Tab>" <gaps inside the table>              (GOOGLE_SHEET_ID)
//        npm run table:confirm -- --csv "<Tab>=path/to/file.csv" <gaps inside>  (the CSV test Sheet)
import { setTimeout as sleep } from "node:timers/promises";
import { SystemClock } from "../clock.ts";
import { loadConfig, loadGoogleConfig } from "../config.ts";
import { createPool } from "../db/pool.ts";
import { createSheetsApi } from "../google/client.ts";
import { GoogleSheet } from "../google/google-sheet.ts";
import { CsvSheetSource } from "../sync/csv-sheet-source.ts";
import type { SheetSource } from "../sync/sheet-source.ts";
import { confirmTable } from "../sync/table-end.ts";

const args = process.argv.slice(2);
const csv = args[0] === "--csv";
const [target, count] = csv ? args.slice(1) : args;
const gapsInside = Number(count);
if (target === undefined || count === undefined || !/^\d+$/.test(count)) {
  console.error('Usage: npm run table:confirm -- "<Tab>" <n>   or   npm run table:confirm -- --csv "<Tab>=file.csv" <n>');
  process.exit(2);
}

let tab = target;
let source: SheetSource;
if (csv) {
  const at = target.indexOf("=");
  if (at <= 0) {
    console.error(`Expected "<Tab>=path/to/file.csv", got "${target}".`);
    process.exit(2);
  }
  tab = target.slice(0, at);
  source = new CsvSheetSource({ [tab]: target.slice(at + 1) });
} else {
  const google = loadGoogleConfig();
  source = new GoogleSheet(createSheetsApi(google), google.sheetId, { sleep: (ms) => sleep(ms) });
}

const pool = createPool(loadConfig().mysql);
try {
  const values = await source.readTab(tab);
  const gaps = await confirmTable(pool, { tab, values, gapsInside, confirmedBy: "cli", clock: new SystemClock() });
  console.log(`Tab "${tab}": ${gaps.length} gap(s) of empty rows.`);
  gaps.forEach((gap, i) =>
    console.log(`  gap ${i + 1}: rows ${gap.from}-${gap.to}, then ${gap.rowsAfter} row(s) with content${i < gapsInside ? " (inside the table)" : ""}`),
  );
  const end = gaps[gapsInside];
  console.log(end === undefined ? "The table is the whole Tab." : `The table ends at row ${end.from - 1}; nothing below is read.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
} finally {
  await pool.end();
}
