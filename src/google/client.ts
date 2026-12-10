import { auth, sheets } from "@googleapis/sheets";
import type { GoogleConfig } from "../config.ts";
import type { SheetsApi } from "./google-sheet.ts";

/** Binds SheetsApi to the real Sheets API v4 with the service account (D-005, D-016). */
export function createSheetsApi(config: GoogleConfig): SheetsApi {
  // JWT accepts only a service account key, unlike GoogleAuth({ keyFile }), which accepts
  // any credential type from the file and is deprecated for that reason.
  const googleAuth = new auth.JWT({
    keyFile: config.credentialsPath,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  const api = sheets({ version: "v4", auth: googleAuth });
  return {
    get: async (params) => (await api.spreadsheets.get(params)).data,
    valuesGet: async (params) => (await api.spreadsheets.values.get(params)).data,
    valuesBatchUpdate: async (params) => (await api.spreadsheets.values.batchUpdate(params)).data,
    batchUpdate: async (params) => (await api.spreadsheets.batchUpdate(params)).data,
  };
}
