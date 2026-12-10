import { randomBytes } from "node:crypto";

/** Crockford base32: no I, L, O, U (D-025). */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const LENGTH = 10;

export const ROW_ID_PATTERN = /^[0-9A-HJKMNP-TV-Z]{10}$/;

export type RandomBytes = (n: number) => Uint8Array;

/** A random Row id: 10 characters, 5 random bits each (50 bits). */
export function generateRowId(random: RandomBytes = randomBytes): string {
  // 256 is a multiple of 32, so the low 5 bits of a random byte are uniform.
  return Array.from(random(LENGTH), (byte) => ALPHABET[byte & 31]).join("");
}

/** `count` new Row ids, none already issued and none repeated in the batch. */
export function newRowIds(
  count: number,
  isIssued: (id: string) => boolean,
  random: RandomBytes = randomBytes,
): string[] {
  const ids = new Set<string>();
  while (ids.size < count) {
    const id = generateRowId(random);
    if (!isIssued(id)) ids.add(id);
  }
  return [...ids];
}
