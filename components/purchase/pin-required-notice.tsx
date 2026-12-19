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
    <div className="flex items-start gap-3 rounded-2xl border border-gray-300 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-800">
      <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
      <div className="flex-1">
        <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Transaction PIN required
        </p>
        <p className="mt-0.5 text-sm text-zinc-600/80 dark:text-zinc-300/70">
          You need to set a 4-digit transaction PIN before you can make purchases.
        </p>
        <Link
          href="/profile"
          className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-zinc-700 underline-offset-2 hover:underline dark:text-zinc-300"
        >
          Set your PIN in Profile <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
