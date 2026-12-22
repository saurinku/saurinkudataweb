"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Smartphone,
  Wifi,
  Tv,
  Zap,
  Wallet,
  ArrowRight,
  ArrowUpRight,
  ArrowDownLeft,
  Loader2,
  Eye,
  EyeOff,
  Users,
  Gift,
  Receipt,
  CheckCircle2,
  Clock,
  Coins,
} from "lucide-react";
import { useEffect, useState } from "react";
import { api, getApiError } from "@/lib/api";
import { toast } from "@/components/ui/use-toast";
import { formatNaira, formatDate } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useServiceVisibility } from "@/lib/pricing";

const quickActions = [
  { href: "/airtime", label: "Buy Airtime", icon: Smartphone, chip: "bg-sky-500/10 text-sky-600 dark:text-sky-300", hover: "hover:border-sky-400/40", service: "AIRTIME" },
  { href: "/data", label: "Buy Data", icon: Wifi, chip: "bg-violet-500/10 text-violet-600 dark:text-violet-300", hover: "hover:border-violet-400/40", service: "DATA" },
  { href: "/cable", label: "Cable TV", icon: Tv, chip: "bg-rose-500/10 text-rose-600 dark:text-rose-300", hover: "hover:border-rose-400/40", service: "CABLE" },
  { href: "/electricity", label: "Electricity", icon: Zap, chip: "bg-amber-500/10 text-amber-600 dark:text-amber-300", hover: "hover:border-amber-400/40", service: "ELECTRICITY" },
  { href: "/referrals", label: "Referrals", icon: Gift, chip: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-300", hover: "hover:border-cyan-400/40", service: "" },
];

function statusBadge(status: string) {
  switch (status) {
    case "SUCCESS":
      return <Badge variant="success">Success</Badge>;
    case "FAILED":
      return <Badge variant="destructive">Failed</Badge>;
    case "PENDING":
      return <Badge variant="warning">Pending</Badge>;
    case "PROCESSING":
      return <Badge variant="info">Processing</Badge>;
    default:
      return <Badge variant="secondary">{status}</Badge>;
  }
}

interface WalletStats {
  totalCount: number;
  successCount: number;
  pendingCount: number;
  failedCount: number;
  monthCount: number;
  totalSpendKobo: number;
}

export default function DashboardPage() {
  const [balanceVisible, setBalanceVisible] = useState(true);
  const serviceVisibility = useServiceVisibility();
  const visibleActions = quickActions.filter(
    (action) => !action.service || serviceVisibility[action.service] !== false
  );

  const { data: walletData, isLoading: walletLoading, error: walletError } = useQuery({
    queryKey: ["wallet"],
    queryFn: async () => {
      const { data } = await api.get("/wallet");
      return data.data;
    },
  });

  const { data: statsData, isLoading: statsLoading, error: statsError } = useQuery({
    queryKey: ["transactions", "stats"],
    queryFn: async () => {
      const { data } = await api.get("/transactions/stats");
      return data.data as WalletStats;
    },
  });

  const { data: txData, isLoading: txLoading, error: txError } = useQuery({
    queryKey: ["transactions", "recent"],
    queryFn: async () => {
      const { data } = await api.get("/transactions?limit=5");
      return data;
    },
  });

  // Surface failed dashboard queries as toasts
  useEffect(() => {
    if (walletError) toast({ title: "Couldn't load wallet", description: getApiError(walletError), variant: "destructive" });
  }, [walletError]);
  useEffect(() => {
    if (statsError) toast({ title: "Couldn't load statistics", description: getApiError(statsError), variant: "destructive" });
  }, [statsError]);
  useEffect(() => {
    if (txError) toast({ title: "Couldn't load transactions", description: getApiError(txError), variant: "destructive" });
  }, [txError]);

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">Your money at a glance</p>
      </div>

      {/* Wallet hero card */}
      <div className="noise relative overflow-hidden rounded-3xl bg-brand-gradient p-8 text-white shadow-xl shadow-emerald-600/20">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-black/15 blur-3xl" />

        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div>
            <p className="flex items-center gap-2 text-sm font-medium text-emerald-50/85">
              <Wallet className="h-4 w-4" />
              Wallet Balance
            </p>
            {walletLoading ? (
              <Loader2 className="mt-3 h-9 w-9 animate-spin text-emerald-100" />
            ) : (
              <p className="mt-2 text-4xl font-extrabold tracking-tight">
                {balanceVisible ? formatNaira(walletData?.available ?? 0) : "₦ ••••••"}
              </p>
            )}
            <p className="mt-1.5 text-sm text-emerald-50/70">
              Ledger: {balanceVisible ? formatNaira(walletData?.ledger ?? 0) : "₦ ••••••"}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setBalanceVisible((v) => !v)}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
              title={balanceVisible ? "Hide balance" : "Show balance"}
              aria-label={balanceVisible ? "Hide balance" : "Show balance"}
            >
              {balanceVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
            <Link
              href="/wallet"
              className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-emerald-700 shadow-md transition-transform hover:scale-[1.03]"
            >
              Fund Wallet
            </Link>
          </div>
        </div>
      </div>

      {/* Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: "Total Transactions",
            value: statsData?.totalCount,
            icon: Receipt,
            chip: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
            hint: `${statsData?.monthCount ?? 0} this month`,
          },
          {
            label: "Successful",
            value: statsData?.successCount,
            icon: CheckCircle2,
            chip: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
            hint:
              statsData && statsData.totalCount > 0
                ? `${Math.round((statsData.successCount / statsData.totalCount) * 100)}% success rate`
                : "—",
          },
          {
            label: "Pending",
            value: statsData?.pendingCount,
            icon: Clock,
            chip: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
            hint: statsData && statsData.pendingCount > 0 ? "Being processed" : "Nothing in flight",
          },
          {
            label: "Total Spent",
            value: statsData ? formatNaira(statsData.totalSpendKobo) : undefined,
            icon: Coins,
            chip: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
            hint: `Across ${statsData?.successCount ?? 0} successful purchases`,
          },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label} className="lift border-border/70">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${stat.chip}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                </div>
                {statsLoading ? (
                  <Loader2 className="mt-4 h-6 w-6 animate-spin text-muted-foreground" />
                ) : (
                  <p className="mt-4 text-2xl font-extrabold tracking-tight">{stat.value ?? 0}</p>
                )}
                <p className="mt-1 text-sm font-medium">{stat.label}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{stat.hint}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Quick actions */}
      <div>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Quick actions
        </h2>
        <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {visibleActions.map((action) => {
            const Icon = action.icon;
            return (
              <Link key={action.href} href={action.href}>
                <Card className={`lift group cursor-pointer border-border/70 transition-colors ${action.hover}`}>
                  <CardContent className="flex flex-col items-start gap-3 p-5">
                    <span
                      className={`flex h-11 w-11 items-center justify-center rounded-xl ${action.chip} transition-transform group-hover:scale-110`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="flex w-full items-center justify-between">
                      <p className="text-sm font-semibold">{action.label}</p>
                      <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Recent Transactions */}
      <Card className="border-border/70">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Recent Transactions</CardTitle>
          <Link href="/transactions">
            <Button variant="ghost" size="sm" className="text-primary">
              View All <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {txLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : !txData?.data?.length ? (
            <div className="flex flex-col items-center py-10 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
                <Users className="h-5 w-5 text-muted-foreground" />
              </span>
              <p className="mt-4 font-medium">No transactions yet</p>
              <p className="mt-1 text-sm text-muted-foreground">Your purchases will show up here.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {txData.data.map((tx: Record<string, unknown>) => (
                <div
                  key={tx.id as string}
                  className="flex items-center justify-between rounded-xl border border-border/60 p-4 transition-colors hover:bg-muted/40"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-full ${
                        tx.direction === "CREDIT"
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                          : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {tx.direction === "CREDIT" ? (
                        <ArrowDownLeft className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </span>
                    <div>
                      <p className="text-sm font-semibold">{tx.description as string}</p>
                      <p className="text-xs text-muted-foreground">
                        {tx.serviceType as string} · {formatDate(tx.createdAt as string)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <p
                      className={`text-sm font-bold ${
                        tx.direction === "CREDIT"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {tx.direction === "CREDIT" ? "+" : "−"}
                      {formatNaira(tx.amount as number)}
                    </p>
                    {statusBadge(tx.status as string)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
