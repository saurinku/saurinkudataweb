"use client";

import * as React from "react";
import { toast as sonnerToast } from "sonner";

/**
 * Toast adapter — the whole app calls `toast({ title, description, variant })`
 * from this module; under the hood it delegates to Sonner, which auto-dismisses
 * after a few seconds (per-variant), supports swipe-to-dismiss and stacking.
 * This replaces the old Radix-based toasts whose 1_000_000 ms removal delay
 * made error toasts stick around forever.
 */

/** How long each variant stays on screen (ms) before auto-dismissing. */
const TOAST_DURATION: Record<NonNullable<ToastVariant>, number> = {
  success: 4000,
  destructive: 7000, // errors linger a little longer so they get read
  default: 5000,
};

type ToastVariant = "default" | "success" | "destructive";

export interface ToastOptions {
  title?: React.ReactNode;
  description?: React.ReactNode;
  variant?: ToastVariant;
  /** Override the per-variant auto-dismiss duration (ms). */
  duration?: number;
}

/** Fire a toast. Returns the Sonner id (usable with sonner.dismiss). */
function toast(options: ToastOptions): string | number {
  const { title, description, variant = "default", duration } = options;
  const ms = duration ?? TOAST_DURATION[variant];
  const renderedTitle = (title ?? "") as React.ReactNode;
  const renderedDescription = description as React.ReactNode;

  if (renderedDescription !== undefined && renderedDescription !== null) {
    // Render the description as a plain child so long messages wrap cleanly.
    return sonnerToast(renderedTitle, {
      description: renderedDescription,
      duration: ms,
    });
  }
  return sonnerToast(renderedTitle, { duration: ms });
}

/** Dismiss a specific toast by id, or every toast when omitted. */
function dismissToast(id?: string | number): void {
  if (id === undefined) sonnerToast.dismiss();
  else sonnerToast.dismiss(id);
}

/**
 * Compatibility hook — pages previously used `const { toast } = useToast()`.
 * The state fields (toasts/dismiss) are kept for type compatibility but no
 * page consumed them directly.
 */
export function useToast() {
  return { toast, dismiss: dismissToast, toasts: [] as unknown[] };
}

export { toast, dismissToast };
