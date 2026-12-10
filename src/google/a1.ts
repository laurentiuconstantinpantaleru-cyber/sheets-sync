/** A 0-based column index as a column letter: 0 → A, 26 → AA. */
export function columnLetter(index: number): string {
  if (!Number.isInteger(index) || index < 0) throw new Error(`Invalid column index ${index}.`);
  let n = index + 1;
  let letters = "";
  while (n > 0) {
    const rest = (n - 1) % 26;
    letters = String.fromCharCode(65 + rest) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

/** The Tab name quoted for A1 notation, apostrophes doubled. */
export function quoteTab(tab: string): string {
  return `'${tab.replaceAll("'", "''")}'`;
}

/** A whole column: 'Tab'!C:C */
export function columnRange(tab: string, column: number): string {
  const letter = columnLetter(column);
  return `${quoteTab(tab)}!${letter}:${letter}`;
}

/** One cell at a 1-based Sheet row and 0-based column: 'Tab'!AB2 */
export function cellRange(tab: string, position: number, column: number): string {
  return `${quoteTab(tab)}!${columnLetter(column)}${position}`;
}
