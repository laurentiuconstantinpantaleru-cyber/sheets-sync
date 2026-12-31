import { readFile } from "node:fs/promises";
import { inflateRawSync } from "node:zlib";

/** One Tab of an .xlsx file: stored values and formulas, both as full rectangles of strings. */
export interface XlsxTab {
  /** Each cell's stored value ("" when none). Numbers and dates stay as stored (e.g. date serials). */
  values: string[][];
  /** Each cell's formula without "=" ("" when the cell holds none). */
  formulas: string[][];
}

/**
 * Reads the Tabs of an .xlsx file, for tests only, without a dependency. It handles what the
 * association's fixture uses: inline and shared strings, numbers and formulas. It does not apply
 * number formats, so it is not the Google API's FORMATTED_VALUE.
 */
export async function readXlsx(path: string): Promise<Record<string, XlsxTab>> {
  const zip = unzip(await readFile(path));
  const text = (name: string) => {
    const entry = zip.get(name);
    if (entry === undefined) throw new Error(`${path}: ${name} is missing`);
    return entry.toString("utf8");
  };

  const shared = zip.has("xl/sharedStrings.xml") ? [...text("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1]!)) : [];
  const targets = new Map(
    [...text("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\b([^>]*)\/?>/g)].map((m) => [attr(m[1]!, "Id"), attr(m[1]!, "Target")]),
  );

  const book: Record<string, XlsxTab> = {};
  for (const m of text("xl/workbook.xml").matchAll(/<sheet\b([^>]*)\/?>/g)) {
    const target = targets.get(attr(m[1]!, "r:id"))!;
    book[decode(attr(m[1]!, "name"))] = readSheet(text(target.startsWith("/") ? target.slice(1) : `xl/${target}`), shared);
  }
  return book;
}

function readSheet(xml: string, shared: string[]): XlsxTab {
  const values: string[][] = [];
  const formulas: string[][] = [];
  let width = 0;
  for (const row of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const r = Number(attr(row[1]!, "r")) - 1;
    values[r] = [];
    formulas[r] = [];
    for (const cell of (row[2] ?? "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = attr(cell[1]!, "r");
      const column = [...ref.replace(/\d+/g, "")].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
      const body = cell[2] ?? "";
      const type = attr(cell[1]!, "t");
      const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
      const value = type === "inlineStr" ? textOf(/<is>([\s\S]*?)<\/is>/.exec(body)?.[1] ?? "") : type === "s" && v !== undefined ? shared[Number(v)]! : decode(v ?? "");
      values[r]![column] = value;
      formulas[r]![column] = decode(/<f\b[^>]*>([\s\S]*?)<\/f>/.exec(body)?.[1] ?? "");
      width = Math.max(width, column + 1);
    }
  }
  const fill = (rows: string[][]) => Array.from(rows, (row) => Array.from({ length: width }, (_, c) => row?.[c] ?? ""));
  return { values: fill(values), formulas: fill(formulas) };
}

/** The files of a zip archive (stored or deflated), from its central directory. */
function unzip(data: Buffer): Map<string, Buffer> {
  let end = data.length - 22;
  while (end >= 0 && data.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error("not a zip archive");
  const files = new Map<string, Buffer>();
  let at = data.readUInt32LE(end + 16);
  for (let i = data.readUInt16LE(end + 10); i > 0; i--) {
    const method = data.readUInt16LE(at + 10);
    const size = data.readUInt32LE(at + 20);
    const nameLength = data.readUInt16LE(at + 28);
    const local = data.readUInt32LE(at + 42);
    const name = data.toString("utf8", at + 46, at + 46 + nameLength);
    const start = local + 30 + data.readUInt16LE(local + 26) + data.readUInt16LE(local + 28);
    const raw = data.subarray(start, start + size);
    if (method !== 0 && method !== 8) throw new Error(`${name}: unsupported zip compression ${method}`);
    files.set(name, method === 8 ? inflateRawSync(raw) : raw);
    at += 46 + nameLength + data.readUInt16LE(at + 30) + data.readUInt16LE(at + 32);
  }
  return files;
}

const attr = (attrs: string, name: string) => new RegExp(`(?:^|\\s)${name.replace(":", "\\:")}="([^"]*)"`).exec(attrs)?.[1] ?? "";
const textOf = (xml: string) => [...xml.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) => decode(m[1]!)).join("");
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e: string) =>
    e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" } as Record<string, string>)[e.toLowerCase()]!,
  );
