import { z } from "zod";

export const PASSWORD_MIN_LENGTH = 10;

/** Same rules as the API (packages/validation/src/password.ts). */
const COMMON_PASSWORDS = new Set([
  "password",
  "password1",
  "password123",
  "passw0rd",
  "p@ssword",
  "p@ssw0rd",
  "admin",
  "admin123",
  "welcome",
  "welcome1",
  "letmein",
  "qwerty",
  "qwerty123",
  "qwertyuiop",
  "abc123",
  "iloveyou",
  "monkey",
  "dragon",
  "football",
  "baseball",
  "sunshine",
  "princess",
  "master",
  "shadow",
  "superman",
  "trustno1",
  "changeme",
  "1q2w3e4r",
  "1qaz2wsx",
  "zaq12wsx",
  "qazwsx",
  "asdfgh",
  "zxcvbn",
  "123456",
  "1234567",
  "12345678",
  "123456789",
  "1234567890",
  "123123",
  "111111",
  "000000",
  "112233",
  "121212",
  "654321",
  "666666",
  "888888",
  "999999",
  "87654321",
  "987654321",
  "saurinku",
  "saurinkudata",
  "access",
  "login",
  "root",
  "guest",
  "default",
  "secret",
  "money",
  "nigeria",
  "kaduna",
]);

function isCommonPassword(value: string): boolean {
  const lower = value.toLowerCase();
  if (COMMON_PASSWORDS.has(lower)) return true;
  const base = lower.replace(/\d+$/, "");
  return base.length > 0 && COMMON_PASSWORDS.has(base);
}

/** Returns an error message, or null when the password is strong enough. */
export function passwordIssue(value: string): string | null {
  if (value.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters`;
  }
  if (value.length > 128) return "Password must be at most 128 characters";
  if (isCommonPassword(value) || /(password|saurinku|123456|qwerty|letmein)/i.test(value)) {
    return "This password is too common. Pick a stronger password.";
  }
  if (/^(.)\1+$/.test(value)) {
    return "This password is too easy to guess. Pick a stronger password.";
  }
  return null;
}

export const strongPasswordSchema = z
  .string()
  .superRefine((value, ctx) => {
    const issue = passwordIssue(value);
    if (issue) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue });
    }
  });
