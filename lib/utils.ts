import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Convert kobo to naira and format as ₦ string */
export function formatNaira(kobo: number): string {
  const naira = kobo / 100;
  return `₦${naira.toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Normalise Nigerian phone input to +234… — accepts local 0XX…, 234…, +234…
 * and bare 10-digit numbers.
 */
export function normalizePhoneNumber(input: string): string {
  const digits = String(input ?? "").replace(/[\s\-().]/g, "");
  if (/^\+234\d{10}$/.test(digits)) return digits;
  if (/^234\d{10}$/.test(digits)) return `+${digits}`;
  if (/^0\d{10}$/.test(digits)) return `+234${digits.slice(1)}`;
  if (/^[789]\d{9}$/.test(digits)) return `+234${digits}`;
  return digits;
}

/**
 * Strip everything a number cannot contain, so a text input still yields a
 * number: letters, spaces, a second decimal point, and (unless allowed) signs.
 */
export function sanitizeNumericInput(
  value: string,
  options: { decimals?: boolean; negative?: boolean } = {},
): string {
  const { decimals = true, negative = false } = options;
  const cleaned = String(value ?? "").replace(decimals ? /[^\d.-]/g : /[^\d-]/g, "");
  const isNegative = negative && cleaned.startsWith("-");
  const unsigned = cleaned.replace(/-/g, "");
  const normalised = decimals
    ? (() => {
        const [whole, ...rest] = unsigned.split(".");
        return rest.length > 0 ? `${whole ?? ""}.${rest.join("")}` : (whole ?? "");
      })()
    : unsigned;
  return isNegative ? `-${normalised}` : normalised;
}

/** Generate a UUID v4 for idempotency keys */
export function generateIdempotencyKey(): string {
  return crypto.randomUUID();
}

/** Format date for display */
export function formatDate(date: string | Date): string {
  return new Intl.DateTimeFormat("en-NG", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

/** Format date short */
export function formatDateShort(date: string | Date): string {
  return new Intl.DateTimeFormat("en-NG", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(date));
}
