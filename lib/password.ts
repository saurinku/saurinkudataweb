import { z } from "zod";

export const PASSWORD_MIN_LENGTH = 8;

/** Same rules as the API (packages/validation/src/password.ts). */
const COMMON_PASSWORDS = new Set([
  "password",
  "password1",
  "password123",
  "12345678",
  "123456789",
  "1234567890",
  "11111111",
  "00000000",
  "aaaaaaaa",
  "qwertyuiop",
  "iloveyou",
  "abcdefgh",
]);

/** Returns an error message, or null when the password is accepted. */
export function passwordIssue(value: string): string | null {
  if (value.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters`;
  }
  if (value.length > 128) return "Password must be at most 128 characters";
  if (COMMON_PASSWORDS.has(value.toLowerCase())) {
    return "This password is too common. Pick another password.";
  }
  return null;
}

export const strongPasswordSchema = z.string().superRefine((value, ctx) => {
  const issue = passwordIssue(value);
  if (issue) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue });
  }
});
