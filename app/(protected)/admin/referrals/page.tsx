"use client";

import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Gift, Loader2, RefreshCw } from "lucide-react";
import { api, getApiError } from "@/lib/api";
import { formatNaira } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/use-toast";
import { useAuth } from "@/providers/auth-provider";
import { userRoles } from "@/lib/roles";

type ServiceKey = "AIRTIME" | "DATA" | "CABLE" | "ELECTRICITY" | "EDUCATION" | "INSURANCE";

const SERVICES: { key: ServiceKey; label: string }[] = [
  { key: "AIRTIME", label: "Airtime" },
  { key: "DATA", label: "Data" },
  { key: "CABLE", label: "Cable TV" },
  { key: "ELECTRICITY", label: "Electricity" },
  { key: "EDUCATION", label: "Education" },
  { key: "INSURANCE", label: "Insurance" },
];

interface CommissionSettings {
  enabled: boolean;
  duration: "LIFETIME" | "UNTIL_DATE";
  endDate: string | null;
  services: Partial<Record<ServiceKey, number>>;
  minMarginKobo: number;
  monthlyCapKobo: number;
}

interface ReferralSettings {
  enabled: boolean;
  referrerBonusKobo: number;
  refereeBonusKobo: number;
  trigger: "REGISTRATION" | "FIRST_PURCHASE";
  minPurchaseAmountKobo: number;
  commission: CommissionSettings;
}

interface CommissionRow {
  id: string;
  serviceType: ServiceKey;
  purchaseAmountKobo: number;
  marginKobo: number;
  amountKobo: number;
  ratePercent: number;
  status: "PENDING" | "CREDITED" | "REVERSED" | "REVERSAL_PENDING";
  reference: string;
  reversalError: string | null;
  createdAt: string;
  creditedAt: string | null;
  reversedAt: string | null;
  referrerEmail: string;
  refereeEmail: string;
}

interface CommissionData {
  items: CommissionRow[];
  total: number;
  summary: {
    creditedKobo: number;
    reversedKobo: number;
    reversalPendingKobo: number;
    pendingCredits: number;
    pendingReversals: number;
  };
}

const emptyRates = (): Record<ServiceKey, string> => ({
  AIRTIME: "",
  DATA: "",
  CABLE: "",
  ELECTRICITY: "",
  EDUCATION: "",
  INSURANCE: "",
});

export default function AdminReferralSettingsPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const roles = userRoles(user);
  const isAdmin = roles.includes("ADMIN") || roles.includes("SUPER_ADMIN");
  const [enabled, setEnabled] = useState(false);
  const [referrerBonus, setReferrerBonus] = useState("");
  const [refereeBonus, setRefereeBonus] = useState("");
  const [trigger, setTrigger] = useState<ReferralSettings["trigger"]>("FIRST_PURCHASE");
  const [minPurchase, setMinPurchase] = useState("");

  const [commissionEnabled, setCommissionEnabled] = useState(false);
  const [commissionDuration, setCommissionDuration] =
    useState<CommissionSettings["duration"]>("LIFETIME");
  const [commissionEndDate, setCommissionEndDate] = useState("");
  const [rates, setRates] = useState<Record<ServiceKey, string>>(emptyRates);
  const [minMargin, setMinMargin] = useState("");
  const [monthlyCap, setMonthlyCap] = useState("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "referral-settings"],
    queryFn: async () => {
      const { data } = await api.get("/admin/referral-settings");
      return data.data as ReferralSettings;
    },
    // Finance staff see commission activity only. Settings need an admin.
    enabled: isAdmin,
  });

  const commissionsQuery = useQuery({
    queryKey: ["admin", "referral-commissions"],
    queryFn: async () => {
      const { data } = await api.get("/admin/referral-commissions?limit=25");
      return data.data as CommissionData;
    },
  });

  useEffect(() => {
    if (data) {
      setEnabled(data.enabled);
      setReferrerBonus((data.referrerBonusKobo / 100).toFixed(2));
      setRefereeBonus((data.refereeBonusKobo / 100).toFixed(2));
      setTrigger(data.trigger);
      setMinPurchase((data.minPurchaseAmountKobo / 100).toFixed(2));

      const commission = data.commission;
      setCommissionEnabled(commission.enabled);
      setCommissionDuration(commission.duration);
      setCommissionEndDate(commission.endDate ?? "");
      setRates({
        AIRTIME: commission.services.AIRTIME ? String(commission.services.AIRTIME) : "",
        DATA: commission.services.DATA ? String(commission.services.DATA) : "",
        CABLE: commission.services.CABLE ? String(commission.services.CABLE) : "",
        ELECTRICITY: commission.services.ELECTRICITY
          ? String(commission.services.ELECTRICITY)
          : "",
        EDUCATION: commission.services.EDUCATION ? String(commission.services.EDUCATION) : "",
        INSURANCE: commission.services.INSURANCE ? String(commission.services.INSURANCE) : "",
      });
      setMinMargin(commission.minMarginKobo ? (commission.minMarginKobo / 100).toFixed(2) : "");
      setMonthlyCap(commission.monthlyCapKobo ? (commission.monthlyCapKobo / 100).toFixed(2) : "");
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const body: Record<string, unknown> = {
        enabled,
        referrerBonus: Number(referrerBonus),
        refereeBonus: Number(refereeBonus) || 0,
        trigger,
        commission: {
          enabled: commissionEnabled,
          duration: commissionDuration,
          endDate: commissionDuration === "UNTIL_DATE" ? commissionEndDate || null : null,
          services: {
            AIRTIME: Number(rates.AIRTIME) || 0,
            DATA: Number(rates.DATA) || 0,
            CABLE: Number(rates.CABLE) || 0,
            ELECTRICITY: Number(rates.ELECTRICITY) || 0,
            EDUCATION: Number(rates.EDUCATION) || 0,
            INSURANCE: Number(rates.INSURANCE) || 0,
          },
          minMargin: Number(minMargin) || 0,
          monthlyCap: Number(monthlyCap) || 0,
        },
      };
      if (trigger === "FIRST_PURCHASE") body.minPurchaseAmount = Number(minPurchase) || 0;
      await api.post("/admin/referral-settings", body);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "referral-settings"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "referral-commissions"] });
      toast({ title: "Referral settings saved" });
    },
    onError: (err) => toast({ title: "Save failed", description: getApiError(err), variant: "destructive" }),
  });

  const retryMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post("/admin/referral-commissions/retry");
      return data.data as { creditsPaid: number; reversalsTaken: number; failures: number };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "referral-commissions"] });
      toast({
        title: "Retry finished",
        description: `${result.creditsPaid} credits paid, ${result.reversalsTaken} reversals taken, ${result.failures} failed.`,
      });
    },
    onError: (err) => toast({ title: "Retry failed", description: getApiError(err), variant: "destructive" }),
  });

  if (isAdmin && isLoading) {
    return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }
  if (isAdmin && error) {
    return <p className="text-destructive">{getApiError(error)}</p>;
  }

  const commissionData = commissionsQuery.data;
  const summary = commissionData?.summary;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Gift className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">{isAdmin ? "Referral Programme" : "Referral Commissions"}</h1>
          <p className="text-sm text-muted-foreground">
            {isAdmin
              ? "Configure bonuses and ongoing commission — changes apply immediately, no restart needed."
              : "View commission paid to referrers, reversals and pending rows."}
          </p>
        </div>
      </div>

      {isAdmin && (
        <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between text-base">
            <span>Programme status</span>
            <span className="flex items-center gap-2">
              <span className={enabled ? "text-sm text-green-600" : "text-sm text-muted-foreground"}>
                {enabled ? "Active" : "Disabled"}
              </span>
              <Switch checked={enabled} onCheckedChange={setEnabled} />
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="referrerBonus">Referrer bonus (₦)</Label>
              <Input
                id="referrerBonus"
                inputMode="decimal"
                placeholder="200.00"
                value={referrerBonus}
                onChange={(e) => setReferrerBonus(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Paid to the referrer's wallet. Current: {formatNaira(Math.round(Number(referrerBonus || 0) * 100))}
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="refereeBonus">New-user welcome bonus (₦, optional)</Label>
              <Input
                id="refereeBonus"
                inputMode="decimal"
                placeholder="0.00"
                value={refereeBonus}
                onChange={(e) => setRefereeBonus(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Set to 0 to disable the welcome bonus.</p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>When is the bonus paid?</Label>
              <Select value={trigger} onValueChange={(v) => setTrigger(v as ReferralSettings["trigger"])}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="FIRST_PURCHASE">After referred user's first purchase</SelectItem>
                  <SelectItem value="REGISTRATION">When the referred user verifies their email</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                &ldquo;First purchase&rdquo; is recommended — it rewards real, active users instead of throwaway accounts.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="minPurchase">Minimum first purchase (₦)</Label>
              <Input
                id="minPurchase"
                inputMode="decimal"
                placeholder="500.00"
                value={minPurchase}
                disabled={trigger !== "FIRST_PURCHASE"}
                onChange={(e) => setMinPurchase(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Bonus only pays when the first purchase is at least this amount.</p>
            </div>
          </div>

          <div className="rounded-md border bg-muted/40 p-4 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">How bonuses work</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Every user picks a unique username at sign-up; it is shown on their Referrals page.</li>
              <li>New users enter that username at registration — self-referral is impossible by design.</li>
              <li>Bonuses are credited once per referred user (duplicate-proof at the database level) and always leave a ledger entry.</li>
            </ul>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between text-base">
            <span>Ongoing commission</span>
            <span className="flex items-center gap-2">
              <span className={commissionEnabled ? "text-sm text-green-600" : "text-sm text-muted-foreground"}>
                {commissionEnabled ? "Active" : "Disabled"}
              </span>
              <Switch checked={commissionEnabled} onCheckedChange={setCommissionEnabled} />
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <p className="text-sm text-muted-foreground">
            The referrer earns a percentage of the realised margin on each successful purchase.
            Choose which services pay and the rate for each one. Set a rate to 0 to stop
            commission for that service.
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>How long does commission run?</Label>
              <Select
                value={commissionDuration}
                onValueChange={(v) => setCommissionDuration(v as CommissionSettings["duration"])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="LIFETIME">For life</SelectItem>
                  <SelectItem value="UNTIL_DATE">Until an end date</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Only purchases made inside the window earn commission.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="commissionEndDate">Commission end date</Label>
              <Input
                id="commissionEndDate"
                type="date"
                value={commissionEndDate}
                disabled={commissionDuration !== "UNTIL_DATE"}
                onChange={(e) => setCommissionEndDate(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                The end date is inclusive. Purchases after this day earn no commission.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <Label>Commission rate per service (% of margin)</Label>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {SERVICES.map((service) => (
                <div key={service.key} className="space-y-1">
                  <Label htmlFor={`rate-${service.key}`} className="text-xs text-muted-foreground">
                    {service.label}
                  </Label>
                  <Input
                    id={`rate-${service.key}`}
                    inputMode="decimal"
                    placeholder="0"
                    value={rates[service.key]}
                    onChange={(e) => setRates((current) => ({ ...current, [service.key]: e.target.value }))}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="minMargin">Minimum margin to pay commission (₦)</Label>
              <Input
                id="minMargin"
                inputMode="decimal"
                placeholder="0.00"
                value={minMargin}
                onChange={(e) => setMinMargin(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Set to 0 to pay on every margin.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="monthlyCap">Monthly cap per referrer (₦)</Label>
              <Input
                id="monthlyCap"
                inputMode="decimal"
                placeholder="0.00"
                value={monthlyCap}
                onChange={(e) => setMonthlyCap(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Set to 0 for no cap.</p>
            </div>
          </div>

          <div className="rounded-md border bg-muted/40 p-4 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Terms</p>
            <p className="mt-2">
              Rates, the end date, the minimum margin and the monthly cap can change at any time.
              Users see this notice on their Referrals page. Changes apply to new purchases only;
              commission already paid is not recalculated.
            </p>
          </div>

          <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
            {saveMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save settings
          </Button>
        </CardContent>
      </Card>
        </>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between text-base">
            <span>Commission activity</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => retryMutation.mutate()}
              disabled={retryMutation.isPending}
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${retryMutation.isPending ? "animate-spin" : ""}`} />
              Retry pending
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {summary && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">Commission paid</p>
                <p className="text-lg font-semibold">{formatNaira(summary.creditedKobo)}</p>
              </div>
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">Taken back on refunds</p>
                <p className="text-lg font-semibold">{formatNaira(summary.reversedKobo)}</p>
              </div>
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">Reversal pending</p>
                <p className="text-lg font-semibold">
                  {summary.pendingReversals} · {formatNaira(summary.reversalPendingKobo)}
                </p>
              </div>
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">Credits pending</p>
                <p className="text-lg font-semibold">{summary.pendingCredits}</p>
              </div>
            </div>
          )}

          {commissionsQuery.isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : commissionsQuery.error ? (
            <p className="py-8 text-center text-sm text-destructive">{getApiError(commissionsQuery.error)}</p>
          ) : (commissionData?.items.length ?? 0) === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No commission rows yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Referrer</TableHead>
                  <TableHead>Service</TableHead>
                  <TableHead>Margin</TableHead>
                  <TableHead>Rate</TableHead>
                  <TableHead>Commission</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {commissionData?.items.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>{new Date(row.createdAt).toLocaleDateString()}</TableCell>
                    <TableCell className="max-w-[180px] truncate text-xs">{row.referrerEmail}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{row.serviceType}</Badge>
                    </TableCell>
                    <TableCell>{formatNaira(row.marginKobo)}</TableCell>
                    <TableCell>{row.ratePercent}%</TableCell>
                    <TableCell className="font-medium">{formatNaira(row.amountKobo)}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          row.status === "CREDITED"
                            ? "success"
                            : row.status === "REVERSED"
                              ? "secondary"
                              : "warning"
                        }
                      >
                        {row.status}
                      </Badge>
                      {row.reversalError && (
                        <p className="mt-1 max-w-[180px] text-xs text-destructive">{row.reversalError}</p>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          <p className="text-xs text-muted-foreground">
            Commission is calculated from the price snapshot saved with each purchase. A purchase
            without a recorded cost is skipped. Refunds reverse the commission; if the referrer's
            wallet is short, the row stays as REVERSAL_PENDING until you retry.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
