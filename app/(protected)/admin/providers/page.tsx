"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Network, Loader2, ShieldAlert, ShieldCheck, Route, BarChart3, Wallet, RefreshCw } from "lucide-react";
import { api, getApiError } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/use-toast";

function statusVariant(status: string) {
  switch (status) {
    case "UP": return "success" as const;
    case "DEGRADED": return "warning" as const;
    case "DOWN": return "destructive" as const;
    case "MAINTENANCE": return "info" as const;
    default: return "secondary" as const;
  }
}

type RoutingSettings = {
  AIRTIME: string | null;
  DATA: string | null;
  CABLE: string | null;
  ELECTRICITY: string | null;
};

const ROUTABLE_SERVICES = ["AIRTIME", "DATA", "CABLE", "ELECTRICITY"] as const;

function AggregatorRoutingCard() {
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "providers", "routing"],
    queryFn: async () => {
      const { data } = await api.get("/admin/providers/routing");
      return data.data as { routing: RoutingSettings; available: Array<{ code: string; name: string }> };
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (patch: Partial<RoutingSettings>) => {
      await api.post("/admin/providers/routing", patch);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "providers", "routing"] });
      toast({ title: "Aggregator routing updated" });
    },
    onError: (err) => toast({ title: "Failed to update routing", description: getApiError(err), variant: "destructive" }),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Route className="h-4 w-4 text-primary" /> Aggregator routing
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Choose which aggregator serves each service. “Auto (priority)” picks the highest-priority active provider.
        </p>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
        ) : error ? (
          <div className="flex items-center gap-2 py-4 text-destructive">
            <ShieldAlert className="h-4 w-4" /> <p>{getApiError(error)}</p>
          </div>
        ) : data ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ROUTABLE_SERVICES.map((service) => (
              <div key={service} className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">{service}</label>
                <Select
                  value={data.routing[service] ?? "auto"}
                  onValueChange={(val) =>
                    updateMutation.mutate({ [service]: val === "auto" ? null : val })
                  }
                  disabled={updateMutation.isPending}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select aggregator" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto">Auto (priority)</SelectItem>
                    {data.available.map((a) => (
                      <SelectItem key={a.code} value={a.code}>{a.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ))}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

type SelectionStatsRow = {
  providerCode: string;
  selectionCount: number;
  lastSelectedAt: string | null;
  servicesSelected: string[];
};

/** Humanize aggregator codes for display ("vtpass" → "VTPass"). */
type ProviderBalanceRow = {
  code: string;
  name: string;
  configured: boolean;
  balance: number | null;
  currency: string | null;
  error: string | null;
};

function formatMoney(amount: number, currency: string) {
  const symbol = currency === "NGN" ? "₦" : `${currency} `;
  return `${symbol}${amount.toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function ProviderBalancesCard() {
  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ["admin", "providers", "balances"],
    queryFn: async () => {
      const { data } = await api.get("/admin/providers/balances");
      return data.data as ProviderBalanceRow[];
    },
  });

  const rows = data ?? [];

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Wallet className="h-4 w-4 text-primary" /> Provider balances
          </CardTitle>
          <Button variant="outline" size="sm" disabled={isFetching} onClick={() => refetch()}>
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          Live wallet balance on each aggregator. This reads the provider API and does not change anything.
        </p>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
        ) : error ? (
          <div className="flex items-center gap-2 py-4 text-destructive">
            <ShieldAlert className="h-4 w-4" /> <p>{getApiError(error)}</p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {rows.map((row) => (
              <div key={row.code} className="rounded-lg border p-4">
                <div className="text-xs font-medium text-muted-foreground">{row.name}</div>
                {row.balance !== null ? (
                  <div className="mt-1 text-2xl font-bold tabular-nums">
                    {formatMoney(row.balance, row.currency ?? "NGN")}
                  </div>
                ) : (
                  <div className="mt-1 text-sm text-destructive">
                    {row.error ?? "Balance not available."}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function aggregatorLabel(code: string) {
  if (code === "mock-provider") return "Mock Provider (dev)";
  if (code === "vtpass") return "VTPass";
  if (code === "pairgate") return "Pairgate";
  if (code === "alrahuz") return "AlrahuzData";
  return code.charAt(0).toUpperCase() + code.slice(1);
}

function SelectionFrequencyCard() {
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "providers", "selection-stats"],
    queryFn: async () => {
      const { data } = await api.get("/admin/providers/selection-stats");
      return data.data as SelectionStatsRow[];
    },
  });

  const resetMutation = useMutation({
    mutationFn: async () => {
      await api.post("/admin/providers/selection-stats/reset");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "providers", "selection-stats"] });
      toast({ title: "Selection analytics reset" });
    },
    onError: (err) => toast({ title: "Failed to reset analytics", description: getApiError(err), variant: "destructive" }),
  });

  const rows = data ?? [];
  const maxCount = Math.max(1, ...rows.map((r) => r.selectionCount));

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <BarChart3 className="h-4 w-4 text-primary" /> Selection frequency
          </CardTitle>
          {rows.length > 0 ? (
            <Button
              variant="outline"
              size="sm"
              disabled={resetMutation.isPending}
              onClick={() => resetMutation.mutate()}
            >
              Reset
            </Button>
          ) : null}
        </div>
        <p className="text-sm text-muted-foreground">
          How often each aggregator was selected to fulfil purchases, most frequent first.
        </p>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
        ) : error ? (
          <div className="flex items-center gap-2 py-4 text-destructive">
            <ShieldAlert className="h-4 w-4" /> <p>{getApiError(error)}</p>
          </div>
        ) : rows.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            No selections recorded yet — stats accumulate as purchases are made.
          </div>
        ) : (
          <div className="space-y-4">
            {rows.map((row) => (
              <div key={row.providerCode} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{aggregatorLabel(row.providerCode)}</span>
                    {row.servicesSelected.map((s) => (
                      <Badge key={s} variant="secondary">{s}</Badge>
                    ))}
                  </div>
                  <div className="flex items-center gap-3">
                    {row.lastSelectedAt ? (
                      <span className="text-xs text-muted-foreground">
                        last {new Date(row.lastSelectedAt).toLocaleDateString()}
                      </span>
                    ) : null}
                    <span className="tabular-nums font-semibold">{row.selectionCount.toLocaleString()}</span>
                  </div>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${Math.max(4, (row.selectionCount / maxCount) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function AdminProvidersPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Network className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Provider Management</h1>
          <p className="text-sm text-muted-foreground">Control routing, status and availability of bill-payment providers.</p>
        </div>
      </div>

      <ProviderBalancesCard />

      <AggregatorRoutingCard />

      <SelectionFrequencyCard />

      <ProvidersTable />
    </div>
  );
}

function ProvidersTable() {
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "providers"],
    queryFn: async () => {
      const { data } = await api.get("/admin/providers");
      return data.data as Array<{
        id: string; name: string; code: string; status: string; supportedServices: string[];
        priority: number; isDefault: boolean; isActive: boolean;
        successRate: number | null; totals: { success: number; failure: number; timeout: number };
      }>;
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...body }: { id: string; status?: string; isActive?: boolean; priority?: number; isDefault?: boolean }) => {
      await api.post(`/admin/providers/${id}`, body);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "providers"] });
      toast({ title: "Provider updated" });
    },
    onError: (err) => toast({ title: "Failed", description: getApiError(err), variant: "destructive" }),
  });

  const providers = data ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Providers</CardTitle>
      </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : error ? (
            <div className="flex flex-col items-center gap-2 py-12 text-destructive">
              <ShieldAlert className="h-6 w-6" />
              <p>{getApiError(error)}</p>
            </div>
          ) : providers.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">No providers configured.</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Provider</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Services</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Success rate</TableHead>
                  <TableHead>Default</TableHead>
                  <TableHead>Active</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {providers.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <div className="font-medium">{p.name}</div>
                      <div className="text-xs text-muted-foreground">{p.code}</div>
                    </TableCell>
                    <TableCell>
                      <Select
                        value={p.status}
                        onValueChange={(val) => updateMutation.mutate({ id: p.id, status: val })}
                        disabled={updateMutation.isPending}
                      >
                        <SelectTrigger className="w-[140px]">
                          <Badge variant={statusVariant(p.status)}>{p.status}</Badge>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="UP">UP</SelectItem>
                          <SelectItem value="DEGRADED">DEGRADED</SelectItem>
                          <SelectItem value="DOWN">DOWN</SelectItem>
                          <SelectItem value="MAINTENANCE">MAINTENANCE</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {(p.supportedServices.length ? p.supportedServices : ["—"]).map((s) => (
                          <Badge key={s} variant="secondary">{s}</Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Select
                        value={String(p.priority)}
                        onValueChange={(val) => updateMutation.mutate({ id: p.id, priority: Number(val) })}
                        disabled={updateMutation.isPending}
                      >
                        <SelectTrigger className="w-[90px]">{p.priority}</SelectTrigger>
                        <SelectContent>
                          {[0, 1, 2, 3, 4, 5, 10].map((n) => (
                            <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      {p.successRate === null ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        <span className={p.successRate < 90 ? "text-destructive font-medium" : ""}>
                          {p.successRate}%
                          <span className="ml-2 text-xs text-muted-foreground">
                            ({p.totals.success}/{p.totals.success + p.totals.failure + p.totals.timeout})
                          </span>
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {p.isDefault ? (
                        <Badge variant="success"><ShieldCheck className="mr-1 h-3 w-3" />Default</Badge>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={updateMutation.isPending}
                          onClick={() => updateMutation.mutate({ id: p.id, isDefault: true })}
                        >
                          Make default
                        </Button>
                      )}
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={p.isActive}
                        disabled={updateMutation.isPending}
                        onCheckedChange={(checked) => updateMutation.mutate({ id: p.id, isActive: checked })}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
  );
}
