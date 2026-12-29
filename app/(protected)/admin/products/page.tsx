"use client";

import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Package, Loader2, Save, Percent, TrendingUp } from "lucide-react";
import { api, getApiError } from "@/lib/api";
import { formatNaira } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/use-toast";

interface PricingRule {
  markupPercent: number;
  feeKobo: number;
  roundUpKobo: number;
}

interface PricingPayload {
  settings: {
    enabled: boolean;
    default: PricingRule;
    services: Record<string, PricingRule>;
    airtimeDiscounts?: Record<string, number>;
    visible?: Record<string, boolean>;
  };
  effective: Record<string, PricingRule>;
}

interface Draft {
  markup: string;
  fee: string;
  round: string;
}

const SERVICES: Array<{ key: string; label: string; hint: string }> = [
  { key: "DATA", label: "Data", hint: "Data bundles from the active aggregator" },
  { key: "CABLE", label: "Cable TV", hint: "DStv, GOtv and Startimes plans" },
  { key: "EDUCATION", label: "Education", hint: "WAEC result checker PINs" },
  { key: "AIRTIME", label: "Airtime", hint: "Markup is added on the provider cost after the airtime discount below" },
  { key: "ELECTRICITY", label: "Electricity", hint: "Sold at face value unless a fee is set" },
];

/** Every service a customer can see on the web and mobile apps. */
const VISIBILITY_SERVICES: Array<{ key: string; label: string; hint: string }> = [
  { key: "AIRTIME", label: "Airtime", hint: "Top-ups for mobile networks" },
  { key: "DATA", label: "Data", hint: "Mobile data bundles" },
  { key: "CABLE", label: "Cable TV", hint: "DStv, GOtv and Startimes plans" },
  { key: "ELECTRICITY", label: "Electricity", hint: "Prepaid and postpaid meters" },
  { key: "EDUCATION", label: "Education", hint: "WAEC result checker PINs" },
  { key: "INSURANCE", label: "Insurance", hint: "Third-party motor insurance" },
];

/** Networks that have an airtime provider discount. */
const AIRTIME_NETWORKS: Array<{ code: string; label: string }> = [
  { code: "MTN", label: "MTN" },
  { code: "GLO", label: "Glo" },
  { code: "AIRTEL", label: "Airtel" },
  { code: "9MOBILE", label: "9mobile" },
];

/** One sample purchase used to preview what a rule does to a customer price. */
const SAMPLE_COST_KOBO = 10_000;

/**
 * Preview of the backend's rule: a positive markup rounds up, a negative
 * markup is a discount and rounds down, and a negative fee is a rebate.
 */
function markedUpPrice(costKobo: number, rule: PricingRule, enabled: boolean): number {
  if (!enabled) return costKobo;
  const marked = costKobo * (1 + rule.markupPercent / 100);
  const priced =
    rule.markupPercent > 0
      ? Math.max(Math.ceil(marked / rule.roundUpKobo) * rule.roundUpKobo, costKobo + 1)
      : rule.markupPercent < 0
        ? Math.max(1, Math.floor(marked / rule.roundUpKobo) * rule.roundUpKobo)
        : costKobo;
  return priced + rule.feeKobo;
}

function toDraft(rule: PricingRule): Draft {
  return {
    markup: String(rule.markupPercent),
    fee: (rule.feeKobo / 100).toFixed(2),
    round: String(rule.roundUpKobo / 100),
  };
}

interface MarginRow {
  serviceType: string;
  transactions: number;
  pricedTransactions: number;
  revenue: number;
  unpricedRevenue: number;
  cost: number;
  margin: number;
  marginPercent: number | null;
}

interface MarginPayload {
  byService: MarginRow[];
  totals: { revenue: number; unpricedRevenue?: number; cost: number; margin: number; marginPercent: number | null };
}

export default function AdminProductsPage() {
  const queryClient = useQueryClient();
  const [enabled, setEnabled] = useState(true);
  const [draft, setDraft] = useState<Record<string, Draft> | null>(null);
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const [airtimeDiscounts, setAirtimeDiscounts] = useState<Record<string, string>>({});

  const pricing = useQuery({
    queryKey: ["admin", "pricing"],
    queryFn: async () => {
      const { data } = await api.get("/admin/pricing");
      return data.data as PricingPayload;
    },
  });

  useEffect(() => {
    if (!pricing.data) return;
    setEnabled(pricing.data.settings.enabled);
    setVisible(pricing.data.settings.visible ?? {});
    const discountDraft: Record<string, string> = {};
    for (const network of AIRTIME_NETWORKS) {
      discountDraft[network.code] = String(pricing.data.settings.airtimeDiscounts?.[network.code] ?? 0);
    }
    setAirtimeDiscounts(discountDraft);
    const next: Record<string, Draft> = {};
    for (const service of SERVICES) {
      next[service.key] = toDraft(
        pricing.data.effective[service.key] ?? pricing.data.settings.default,
      );
    }
    setDraft(next);
  }, [pricing.data]);

  const margin = useQuery({
    queryKey: ["admin", "reports", "margin"],
    queryFn: async () => {
      const { data } = await api.get("/admin/reports/margin");
      return data.data as MarginPayload;
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      if (!draft) return;
      const services: Record<string, PricingRule> = {};
      for (const service of SERVICES) {
        const row = draft[service.key];
        const markupPercent = Number(row?.markup ?? 0);
        const feeNaira = Number(row?.fee ?? 0);
        const roundNaira = Number(row?.round ?? 1);
        if (!Number.isFinite(markupPercent) || markupPercent < -100 || markupPercent > 100) {
          throw new Error(`${service.label}: markup must be between -100% (free) and 100%`);
        }
        if (!Number.isFinite(feeNaira) || feeNaira < -10000 || feeNaira > 10000) {
          throw new Error(`${service.label}: service fee must be between -₦10,000 and ₦10,000`);
        }
        if (!Number.isFinite(roundNaira) || roundNaira < 1) {
          throw new Error(`${service.label}: rounding step must be at least ₦1`);
        }
        services[service.key] = {
          markupPercent,
          feeKobo: Math.round(feeNaira * 100),
          roundUpKobo: Math.round(roundNaira * 100),
        };
      }
      const discounts: Record<string, number> = {};
      for (const network of AIRTIME_NETWORKS) {
        const value = Number(airtimeDiscounts[network.code] ?? 0);
        if (!Number.isFinite(value) || value < 0 || value > 100) {
          throw new Error(`Airtime ${network.label}: provider discount must be between 0% and 100%`);
        }
        discounts[network.code] = value;
      }
      await api.post("/admin/pricing", { enabled, services, airtimeDiscounts: discounts, visible });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "pricing"] });
      queryClient.invalidateQueries({ queryKey: ["pricing"] });
      toast({ title: "Saved", description: "New prices and service visibility apply on the next load." });
    },
    onError: (err) => toast({ title: "Could not save", description: getApiError(err), variant: "destructive" }),
  });

  const setRow = (key: string, field: keyof Draft, value: string) =>
    setDraft((current) => (current ? { ...current, [key]: { ...current[key]!, [field]: value } } : current));

  const ruleFor = (key: string): PricingRule | null => {
    const row = draft?.[key];
    if (!row) return null;
    const markupPercent = Number(row.markup);
    const feeNaira = Number(row.fee);
    const roundNaira = Number(row.round);
    if (!Number.isFinite(markupPercent) || !Number.isFinite(feeNaira) || !Number.isFinite(roundNaira)) return null;
    return { markupPercent, feeKobo: Math.round(feeNaira * 100), roundUpKobo: Math.max(100, Math.round(roundNaira * 100)) };
  };

  const marginRows = margin.data?.byService ?? [];
  const marginTotals = margin.data?.totals;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Package className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Products &amp; Pricing</h1>
          <p className="text-sm text-muted-foreground">
            Plan prices are built from the aggregator&apos;s cost plus the markup you set here, so the price a customer
            sees is the price they are charged.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Percent className="h-4 w-4 text-primary" /> Margin rules
            </CardTitle>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Apply markup</span>
              <Switch checked={enabled} onCheckedChange={setEnabled} disabled={!draft} />
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            Selling price = aggregator cost + markup %, rounded to the step below, then the flat service fee is added once
            per purchase. A 0% markup with no fee sells at cost. Enter a negative markup (e.g. -2 for a 2% discount) or a
            negative fee (e.g. -50 for ₦50 off) to sell below cost.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          {pricing.isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : pricing.error ? (
            <p className="text-destructive">{getApiError(pricing.error)}</p>
          ) : draft ? (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Service</TableHead>
                      <TableHead>Markup / discount %</TableHead>
                      <TableHead>Flat fee (₦)</TableHead>
                      <TableHead>Round up to (₦)</TableHead>
                      <TableHead>Customer pays on ₦100.00 cost</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {SERVICES.map((service) => {
                      const rule = ruleFor(service.key);
                      return (
                        <TableRow key={service.key}>
                          <TableCell>
                            <div className="font-medium">{service.label}</div>
                            <div className="text-xs text-muted-foreground">{service.hint}</div>
                          </TableCell>
                          <TableCell>
                            <Input
                              className="h-9 w-24"
                              inputMode="decimal"
                              value={draft[service.key]?.markup ?? ""}
                              onChange={(e) => setRow(service.key, "markup", e.target.value)}
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              className="h-9 w-24"
                              inputMode="decimal"
                              value={draft[service.key]?.fee ?? ""}
                              onChange={(e) => setRow(service.key, "fee", e.target.value)}
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              className="h-9 w-24"
                              inputMode="decimal"
                              value={draft[service.key]?.round ?? ""}
                              onChange={(e) => setRow(service.key, "round", e.target.value)}
                            />
                          </TableCell>
                          <TableCell>
                            {rule ? (
                              <div className="flex items-center gap-2">
                                <span className="tabular-nums">{formatNaira(markedUpPrice(SAMPLE_COST_KOBO, rule, enabled))}</span>
                                {rule.markupPercent === 0 && rule.feeKobo === 0 ? (
                                  <Badge variant="outline">at cost</Badge>
                                ) : rule.markupPercent < 0 || rule.feeKobo < 0 ? (
                                  <Badge variant="outline">discount</Badge>
                                ) : null}
                              </div>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <p className="text-xs text-muted-foreground">
                A percentage discount goes in the markup column (e.g. -2 gives 2% off the cost), because the fee column is
                a flat naira amount charged once per purchase, not a percentage.
              </p>
              <div className="rounded-xl border border-border/60 p-4">
                <p className="text-sm font-medium">Airtime provider discount (%)</p>
                <p className="text-xs text-muted-foreground">
                  What your airtime provider takes off the face value. 2% means ₦100 airtime costs you ₦98. The airtime
                  markup % in the table above is added on that cost, so the airtime page shows the provider cost, your
                  margin and the amount to pay.
                </p>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {AIRTIME_NETWORKS.map((network) => (
                    <div key={network.code} className="space-y-1">
                      <Label htmlFor={`airtime-discount-${network.code}`} className="text-xs text-muted-foreground">
                        {network.label}
                      </Label>
                      <Input
                        id={`airtime-discount-${network.code}`}
                        className="h-9"
                        inputMode="decimal"
                        value={airtimeDiscounts[network.code] ?? ""}
                        onChange={(e) =>
                          setAirtimeDiscounts((current) => ({ ...current, [network.code]: e.target.value }))
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex justify-end">
                <Button onClick={() => save.mutate()} disabled={save.isPending}>
                  {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                  Save pricing
                </Button>
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Package className="h-4 w-4 text-primary" /> Services shown to customers
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Turn a service off to hide it from the web app and the mobile app. A hidden service cannot be opened or bought
            until you turn it back on.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          {VISIBILITY_SERVICES.map((service) => (
            <div
              key={service.key}
              className="flex items-center justify-between gap-4 rounded-xl border border-border/60 p-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium">{service.label}</p>
                  {visible[service.key] === false ? <Badge variant="outline">hidden</Badge> : null}
                </div>
                <p className="text-xs text-muted-foreground">{service.hint}</p>
              </div>
              <Switch
                checked={visible[service.key] !== false}
                onCheckedChange={(checked) =>
                  setVisible((current) => ({ ...current, [service.key]: checked }))
                }
                disabled={!pricing.data}
              />
            </div>
          ))}
          <div className="flex justify-end">
            <Button onClick={() => save.mutate()} disabled={save.isPending || !draft}>
              {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Save visibility
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <TrendingUp className="h-4 w-4 text-primary" /> Margin to date
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Realised margin on settled sales, using the cost recorded with each purchase.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          {margin.isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : margin.error ? (
            <p className="text-destructive">{getApiError(margin.error)}</p>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-muted-foreground">Revenue</p>
                  <p className="text-2xl font-bold">{formatNaira(margin.data?.totals.revenue ?? 0)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Cost</p>
                  <p className="text-2xl font-bold">{formatNaira(margin.data?.totals.cost ?? 0)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Margin</p>
                  <p className="text-2xl font-bold">
                    {formatNaira(margin.data?.totals.margin ?? 0)}
                    {marginTotals?.marginPercent !== null && marginTotals?.marginPercent !== undefined ? (
                      <span className="ml-2 text-sm font-normal text-muted-foreground">{marginTotals.marginPercent}%</span>
                    ) : null}
                  </p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Service</TableHead>
                      <TableHead>Sales</TableHead>
                      <TableHead>Revenue</TableHead>
                      <TableHead>Cost</TableHead>
                      <TableHead>Margin</TableHead>
                      <TableHead>Margin %</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {marginRows.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                          No settled sales yet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      marginRows.map((row) => (
                        <TableRow key={row.serviceType}>
                          <TableCell className="font-medium">{row.serviceType}</TableCell>
                          <TableCell>{row.pricedTransactions}</TableCell>
                          <TableCell>{formatNaira(row.revenue)}</TableCell>
                          <TableCell className="text-muted-foreground">{formatNaira(row.cost)}</TableCell>
                          <TableCell className={row.margin < 0 ? "text-destructive" : ""}>{formatNaira(row.margin)}</TableCell>
                          <TableCell>{row.marginPercent === null ? "—" : `${row.marginPercent}%`}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
              {marginTotals?.unpricedRevenue ? (
                <p className="text-xs text-muted-foreground">
                  {formatNaira(marginTotals.unpricedRevenue)} of sales were made before pricing was recorded and have no
                  known cost, so they are excluded from margin.
                </p>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
