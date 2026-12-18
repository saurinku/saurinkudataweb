"use client";

import { useQuery } from "@tanstack/react-query";
import { Gift, Copy, Users, Wallet, CheckCheck, TrendingUp, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { api, getApiError } from "@/lib/api";
import { formatNaira } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/components/ui/use-toast";

interface Award {
  id: string;
  trigger: string;
  amount: number;
  reference: string;
  creditedAt: string | null;
  createdAt: string;
}

interface Commission {
  id: string;
  serviceType: string;
  amountKobo: number;
  status: string;
  creditedAt: string | null;
  createdAt: string;
}

interface ReferredUser {
  id: string;
  username: string;
  joinedAt: string;
  status: string;
}

interface Stats {
  username: string | null;
  referralCode: string | null;
  referralLink: string | null;
  referredUsers: ReferredUser[];
  referredCount: number;
  totalEarnedKobo: number;
  totalBonusKobo: number;
  totalCommissionKobo: number;
  recentAwards: Award[];
  recentCommissions: Commission[];
  commissionProgram: {
    enabled: boolean;
    duration: "LIFETIME" | "UNTIL_DATE";
    endDate: string | null;
    services: string[];
    monthlyCapKobo: number;
  };
}

const SERVICE_LABELS: Record<string, string> = {
  AIRTIME: "Airtime",
  DATA: "Data",
  CABLE: "Cable TV",
  ELECTRICITY: "Electricity",
  EDUCATION: "Education",
  INSURANCE: "Insurance",
};

export default function ReferralsPage() {
  const [copied, setCopied] = useState<"link" | "code" | null>(null);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const { data, isLoading, error } = useQuery({
    queryKey: ["referrals", "stats"],
    queryFn: async () => {
      const { data } = await api.get("/referrals/stats");
      return data.data as Stats;
    },
  });

  const handle = data?.username ?? data?.referralCode ?? null;
  const referralLink =
    data?.referralLink ??
    (handle && origin ? `${origin}/register?ref=${encodeURIComponent(handle)}` : null);

  async function copyValue(value: string | null, kind: "link" | "code") {
    if (!value) return;
    await navigator.clipboard.writeText(value);
    setCopied(kind);
    toast({ title: kind === "link" ? "Referral link copied!" : "Username copied!" });
    setTimeout(() => setCopied(null), 2000);
  }

  async function shareLink() {
    if (!referralLink) return;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "Join SaurinkuData",
          text: "Join SaurinkuData with my referral link:",
          url: referralLink,
        });
      } catch {
        // The user closed the share sheet — nothing to do.
      }
      return;
    }
    await copyValue(referralLink, "link");
  }

  const awards = data?.recentAwards ?? [];
  const commissions = data?.recentCommissions ?? [];
  const referredUsers = data?.referredUsers ?? [];
  const program = data?.commissionProgram;
  const activeServices = program?.services ?? [];

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div className="flex items-center gap-4">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
          <Gift className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Referrals</h1>
          <p className="text-sm text-muted-foreground">
            Earn bonuses when people you refer join. Keep earning commission when they keep buying.
          </p>
        </div>
      </div>

      {error && <p className="text-destructive">{getApiError(error)}</p>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total earned</CardTitle>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{isLoading ? "…" : formatNaira(data?.totalEarnedKobo ?? 0)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Commission earned</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              {isLoading ? "…" : formatNaira(data?.totalCommissionKobo ?? 0)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">People referred</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{isLoading ? "…" : data?.referredCount ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Recent bonuses</CardTitle>
            <CheckCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{isLoading ? "…" : awards.length}</p>
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden border-border/70">
        <CardContent className="p-0">
          <div className="noise relative bg-brand-gradient p-7 text-white">
            <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-white/10 blur-3xl" />
            <CardTitle className="text-base text-emerald-50/90">Your referral link</CardTitle>
            <div className="relative mt-4 rounded-xl border border-white/25 bg-white/10 px-5 py-3 font-mono text-sm font-semibold break-all backdrop-blur">
              {isLoading ? "…" : referralLink ?? "—"}
            </div>
            <div className="relative mt-4 flex flex-wrap items-center gap-3">
              <Button
                size="sm"
                className="bg-white text-emerald-700 hover:bg-emerald-50"
                onClick={() => copyValue(referralLink, "link")}
                disabled={!referralLink}
              >
                {copied === "link" ? <CheckCheck className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />}
                {copied === "link" ? "Copied" : "Copy link"}
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                onClick={shareLink}
                disabled={!referralLink}
              >
                <Share2 className="mr-2 h-4 w-4" />
                Share
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-emerald-50/90 hover:bg-white/10 hover:text-white"
                onClick={() => copyValue(handle, "code")}
                disabled={!handle}
              >
                {copied === "code" ? <CheckCheck className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />}
                {copied === "code" ? "Copied" : `Copy username: ${handle ?? ""}`}
              </Button>
            </div>
            <p className="relative mt-4 max-w-md text-sm text-emerald-50/80">
              Send this link to a friend. It opens the sign-up page with your username already
              filled in, so the referral is counted. Your bonuses and commission arrive in your
              wallet.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">People you referred</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {referredUsers.length === 0 ? (
            <div className="py-10 text-center text-muted-foreground">
              No one yet. Share your username to get your first referral.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Username</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {referredUsers.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="font-mono font-medium">{u.username}</TableCell>
                    <TableCell>{new Date(u.joinedAt).toLocaleDateString()}</TableCell>
                    <TableCell>
                      <Badge variant={u.status === "ACTIVE" ? "success" : "warning"}>
                        {u.status === "ACTIVE" ? "Active" : "Pending"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Commission</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {program?.enabled ? (
            <>
              <p className="text-sm text-muted-foreground">
                You earn a percentage of the margin when people you referred buy the following
                services as listed below
              </p>
              <div className="flex flex-wrap gap-2">
                {activeServices.length === 0 ? (
                  <span className="text-sm text-muted-foreground">No service is active yet.</span>
                ) : (
                  activeServices.map((service) => (
                    <Badge key={service} variant="secondary">
                      {SERVICE_LABELS[service] ?? service}
                    </Badge>
                  ))
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {program.duration === "UNTIL_DATE" && program.endDate
                  ? `Commission runs until ${program.endDate} (inclusive).`
                  : "Commission runs for life."}
                {program.monthlyCapKobo > 0
                  ? ` The monthly cap is ${formatNaira(program.monthlyCapKobo)}.`
                  : ""}
              </p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Ongoing commission is not active right now. Your username still works for bonuses.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Commission history</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {commissions.length === 0 ? (
            <div className="py-10 text-center text-muted-foreground">No commission yet.</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>When</TableHead>
                  <TableHead>Service</TableHead>
                  <TableHead>Commission</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {commissions.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>{new Date(c.creditedAt ?? c.createdAt).toLocaleDateString()}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{SERVICE_LABELS[c.serviceType] ?? c.serviceType}</Badge>
                    </TableCell>
                    <TableCell className="font-medium">{formatNaira(c.amountKobo)}</TableCell>
                    <TableCell>
                      <Badge variant={c.status === "CREDITED" ? "success" : "warning"}>
                        {c.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <p className="border-t px-6 py-3 text-xs text-muted-foreground">
            Commission rates and terms can change at any time. We will update this page when they
            do. Changes apply to new purchases only.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Bonus history</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {awards.length === 0 ? (
            <div className="py-10 text-center text-muted-foreground">No referral bonuses yet.</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>When</TableHead>
                  <TableHead>Trigger</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {awards.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>{new Date(a.creditedAt ?? a.createdAt).toLocaleDateString()}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">
                        {a.trigger === "FIRST_PURCHASE" ? "First purchase" : "Verified sign-up"}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-medium">{formatNaira(a.amount)}</TableCell>
                    <TableCell>
                      <Badge variant={a.creditedAt ? "success" : "warning"}>
                        {a.creditedAt ? "Credited" : "Pending"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
