// Read-only Sync run of the fictitious test Sheet: npm run sync:fixtures
// Arguments: Tab=path/to/file.csv ...
import { SystemClock } from "../clock.ts";
import { loadConfig } from "../config.ts";
import { createPool } from "../db/pool.ts";
import { CsvSheetSource } from "../sync/csv-sheet-source.ts";
import { runReadOnlySync } from "../sync/run-read-only.ts";

const files: Record<string, string> = {};
for (const arg of process.argv.slice(2)) {
  const at = arg.indexOf("=");
  if (at <= 0 || at === arg.length - 1) {
    console.error(`Expected Tab=path/to/file.csv, got "${arg}".`);
    process.exit(2);
  }
  files[arg.slice(0, at)] = arg.slice(at + 1);
}
if (Object.keys(files).length === 0) {
  console.error("Usage: sync-fixtures Tab=path/to/file.csv [Tab=path ...]");
  process.exit(2);
}

const pool = createPool(loadConfig().mysql);
try {
  const result = await runReadOnlySync({
    pool,
    source: new CsvSheetSource(files),
    tabs: Object.keys(files),
    clock: new SystemClock(),
    trigger: "fixtures",
  });
  if (result.status === "failed") {
    console.error(`Sync run ${result.syncRunId} failed: ${result.error}`);
    process.exitCode = 1;
  } else {
    console.log(`Sync run ${result.syncRunId} succeeded.`);
    for (const t of result.tabs) {
      console.log(`  ${t.tab}: ${t.rowsSaved} rows saved, ${t.emptyRowsSkipped} empty rows skipped`);
    }
  }
} finally {
  await pool.end();
}
