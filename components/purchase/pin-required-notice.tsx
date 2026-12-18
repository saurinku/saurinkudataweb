"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ShieldAlert, ArrowRight } from "lucide-react";
import { api } from "@/lib/api";

export function PinRequiredNotice() {
  const { data, isLoading } = useQuery({
    queryKey: ["users", "me", "pin-status"],
    queryFn: async () => {
      const { data } = await api.get("/users/me/transaction-pin/status");
      return data.data as { pinSet: boolean };
    },
    staleTime: 30_000,
  });

  if (isLoading || data?.pinSet !== false) return null;

  return (
    <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
      <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
      <div className="flex-1">
        <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
          Transaction PIN required
        </p>
        <p className="mt-0.5 text-sm text-amber-800/80 dark:text-amber-200/70">
          You need to set a 4-digit transaction PIN before you can make purchases.
        </p>
        <Link
          href="/profile"
          className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-amber-700 underline-offset-2 hover:underline dark:text-amber-300"
        >
          Set your PIN in Profile <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
