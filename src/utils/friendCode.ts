/**
 * Friend code generation — spec §6.2 / §4.4.
 * 8 uppercase chars, ambiguous glyphs (0/O, 1/I/L) excluded.
 */

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // 30 chars
const CODE_LENGTH = 8;

export function generateFriendCode(): string {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return code;
}

/** Generate a code guaranteed not to collide with any already in use. */
export function generateUniqueFriendCode(taken: Set<string>): string {
  let code = generateFriendCode();
  while (taken.has(code)) {
    code = generateFriendCode();
  }
  return code;
}

/** Normalize user input: uppercase, strip anything outside the alphabet. */
export function normalizeFriendCode(input: string): string {
  return input
    .toUpperCase()
    .split('')
    .filter((c) => ALPHABET.includes(c))
    .join('')
    .slice(0, CODE_LENGTH);
}

export function isCompleteFriendCode(input: string): boolean {
  return normalizeFriendCode(input).length === CODE_LENGTH;
}
