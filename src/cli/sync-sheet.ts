// Sync run with Row ids on the Google Sheet in GOOGLE_SHEET_ID (D-025, D-027).
// Usage: npm run sync:sheet -- <Tab> [<Tab> ...]
import { setTimeout as sleep } from "node:timers/promises";
import { SystemClock } from "../clock.ts";
import { loadConfig, loadGoogleConfig } from "../config.ts";
import { createPool } from "../db/pool.ts";
import { createSheetsApi } from "../google/client.ts";
import { GoogleSheet } from "../google/google-sheet.ts";
import { runSync } from "../sync/run-sync.ts";

const tabs = process.argv.slice(2);
if (tabs.length === 0) {
  console.error("Usage: npm run sync:sheet -- <Tab> [<Tab> ...]");
  process.exit(2);
}

const config = loadConfig();
const google = loadGoogleConfig();
const sheet = new GoogleSheet(createSheetsApi(google), google.sheetId, { sleep: (ms) => sleep(ms) });
const pool = createPool(config.mysql);
try {
  const result = await runSync({ pool, sheet, tabs, clock: new SystemClock(), trigger: "cli" });
  if (result.status === "failed") {
    console.error(`Sync run ${result.syncRunId} failed: ${result.error}`);
    process.exitCode = 1;
  } else {
    console.log(`Sync run ${result.syncRunId} succeeded.`);
    for (const t of result.tabs) {
      console.log(
        `  ${t.tab}: ${t.status}${t.reason === undefined ? "" : ` (${t.reason})`}, ${t.rowsSeen} rows, ${t.newRowIds} new Row ids (${t.duplicatesReplaced} duplicates), ` +
          `${t.conflicts} conflicts, ${t.pendingDeletions} pending deletions, ${t.emptyRowsSkipped} empty rows skipped` +
          (t.rowsOutsideTable > 0 ? `, ${t.rowsOutsideTable} rows with content outside the table (see the log)` : ""),
      );
    }
  }
} finally {
  await pool.end();
}
