"use client";

import { Toaster as SonnerToaster } from "sonner";
import { CheckCircle2, Info, XCircle } from "lucide-react";

/**
 * Sonner toaster with the app's look: variant icons, bottom-right position,
 * dark-mode aware. Toasts auto-dismiss (durations set in use-toast.ts) and
 * can be swiped away or dismissed manually.
 */

const toastOptions = {
  style: {
    borderRadius: "1rem",
  },
  classNames: {
    default:
      "border border-border/80 bg-background/95 text-foreground backdrop-blur shadow-lg shadow-black/[0.08]",
    success:
      "border border-emerald-200 bg-emerald-50/95 text-emerald-900 backdrop-blur dark:border-emerald-500/30 dark:bg-emerald-950/90 dark:text-emerald-100",
    error:
      "border border-rose-200 bg-rose-50/95 text-rose-900 backdrop-blur dark:border-rose-500/30 dark:bg-rose-950/90 dark:text-rose-100",
  },
};

export function Toaster() {
  return (
    <SonnerToaster
      position="bottom-right"
      gap={8}
      icons={{
        success: <CheckCircle2 className="h-5 w-5 text-emerald-500 dark:text-emerald-400" />,
        error: <XCircle className="h-5 w-5 text-rose-500 dark:text-rose-400" />,
        info: <Info className="h-5 w-5 text-primary" />,
      }}
      toastOptions={toastOptions}
    />
  );
}
