/**
 * Where a sync reads Tabs from. A Tab is returned as rows of cell values, the same
 * shape the Google Sheets API returns, so the Google adapter can replace the CSV one.
 */
export interface SheetSource {
  readTab(tab: string): Promise<string[][]>;
}
