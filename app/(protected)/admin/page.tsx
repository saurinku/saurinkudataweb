"use client";

import { useQuery } from "@tanstack/react-query";
import { Users, ArrowRightLeft, Wallet, TrendingUp, Loader2, Activity } from "lucide-react";
import { useEffect } from "react";
import { api, getApiError } from "@/lib/api";
import { formatNaira } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/components/ui/use-toast";

interface AdminDashboardStats {
  users: { total: number; active: number };
  wallets: {
    total: number;
    totalAvailableKobo: number;
    totalLedgerKobo: number;
  };
  transactions: { total: number; successful: number; failed: number; pending: number };
  volume: { today: number; month: number };
  today: { transactions: number };
}

export default function AdminDashboardPage() {
  const { data: stats, isLoading, error } = useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: async () => {
      const { data } = await api.get("/admin/dashboard");
      return data.data as AdminDashboardStats;
    },
  });

  useEffect(() => {
    if (error) toast({ title: "Couldn't load statistics", description: getApiError(error), variant: "destructive" });
  }, [error]);

  const statCards = [
    {
      title: "Total Users",
      value: stats ? String(stats.users.total) : "—",
      hint: stats ? `${stats.users.active} active` : "",
      icon: Users,
      chip: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
    },
    {
      title: "Transactions",
      value: stats ? String(stats.transactions.total) : "—",
      hint: stats
        ? `${stats.transactions.successful} successful · ${stats.transactions.failed} failed · ${stats.transactions.pending} pending`
        : "",
      icon: ArrowRightLeft,
      chip: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    },
    {
      title: "Total Volume (This Month)",
      value: stats ? formatNaira(stats.volume.month) : "—",
      hint: stats ? `${formatNaira(stats.volume.today)} today · ${stats.today.transactions} transactions` : "",
      icon: TrendingUp,
      chip: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
    },
    {
      title: "Total Wallets",
      value: stats ? String(stats.wallets.total) : "—",
      hint: stats
        ? `${formatNaira(stats.wallets.totalAvailableKobo)} held · ${formatNaira(stats.wallets.totalLedgerKobo)} ledger`
        : "",
      icon: Wallet,
      chip: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* Header */}
      <div className="flex items-center gap-4">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Activity className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Admin Dashboard</h1>
          <p className="text-sm text-muted-foreground">Platform-wide statistics and management</p>
        </div>
      </div>

      {/* Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.title} className="lift border-border/70">
              <CardContent className="p-5">
                <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${stat.chip}`}>
                  <Icon className="h-5 w-5" />
                </span>
                {isLoading ? (
                  <Loader2 className="mt-4 h-6 w-6 animate-spin text-muted-foreground" />
                ) : (
                  <p className="mt-4 text-2xl font-extrabold tracking-tight">{stat.value}</p>
                )}
                <p className="mt-1 text-sm font-medium">{stat.title}</p>
                {stat.hint ? <p className="mt-0.5 text-xs text-muted-foreground">{stat.hint}</p> : null}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Quick links */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card
          className="lift cursor-pointer border-border/70"
          onClick={() => (window.location.href = "/admin/users")}
        >
          <CardContent className="flex items-center justify-between p-6">
            <div>
              <p className="font-semibold">Manage Users</p>
              <p className="text-sm text-muted-foreground">View, suspend, and activate users</p>
            </div>
            <Users className="h-5 w-5 text-muted-foreground" />
          </CardContent>
        </Card>

        <Card
          className="lift cursor-pointer border-border/70"
          onClick={() => (window.location.href = "/admin/transactions")}
        >
          <CardContent className="flex items-center justify-between p-6">
            <div>
              <p className="font-semibold">View Transactions</p>
              <p className="text-sm text-muted-foreground">Browse all platform transactions</p>
            </div>
            <ArrowRightLeft className="h-5 w-5 text-muted-foreground" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
