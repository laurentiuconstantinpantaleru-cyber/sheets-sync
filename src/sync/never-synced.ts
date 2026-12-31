/**
 * The association's identity-document columns: never mapped, never synced (D-029). Matched
 * leniently (spaces, case, ş/ș, ţ/ț), so a respelled header is still dropped: more, never less.
 */
const NEVER_SYNCED = [
  "CNP",
  "Serie şi număr buletin",
  "Domiciliul din buletin",
  "Data naşterii",
  "Data eliberării buletinului",
  "(buletinul) Eliberat de: ",
];

const key = (header: string) =>
  header.trim().replace(/\s+/g, " ").toLocaleLowerCase("ro").replace(/ş/g, "ș").replace(/ţ/g, "ț");

const KEYS = new Set(NEVER_SYNCED.map(key));

export function isNeverSynced(header: string): boolean {
  return KEYS.has(key(header));
}
