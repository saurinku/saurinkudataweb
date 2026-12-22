"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { RefreshCcw, Loader2, ChevronLeft, ChevronRight, ShieldAlert } from "lucide-react";
import { api, getApiError } from "@/lib/api";
import { formatNaira, formatDate } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/use-toast";

interface UnresolvedTx {
  id: string; internalReference: string; serviceType: string; status: string;
  amount: number; providerReference: string | null; createdAt: string;
}
interface RecordRow {
  id: string; transactionId: string; previousStatus: string; providerStatus: string | null;
  actionTaken: string; metadata: Record<string, unknown> | null; createdAt: string;
}

function actionVariant(action: string) {
  switch (action) {
    case "CONFIRMED_SUCCESS": return "success" as const;
    case "REFUNDED": return "info" as const;
    case "ALREADY_REFUNDED": return "secondary" as const;
    case "FAILED_NO_REFUND": return "warning" as const;
    case "REFUND_FAILED": return "destructive" as const;
    case "DEFERRED": return "secondary" as const;
    default: return "secondary" as const;
  }
}

export default function AdminReconciliationPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const limit = 20;

  const unresolved = useQuery({
    queryKey: ["admin", "reconciliation", "unresolved"],
    queryFn: async () => {
      const { data } = await api.get("/admin/reconciliation/unresolved");
      return data.data as UnresolvedTx[];
    },
  });

  const records = useQuery({
    queryKey: ["admin", "reconciliation", "records", page],
    queryFn: async () => {
      const { data } = await api.get(`/admin/reconciliation/records?page=${page}&limit=${limit}`);
      return data as { data: RecordRow[]; meta: { total: number } };
    },
  });

  const runSweep = useMutation({
    mutationFn: async () => {
      const { data } = await api.post("/admin/reconciliation/run");
      return data.data as { checked: number; resolved: number; refunded: number; confirmed: number };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "reconciliation"] });
      toast({
        title: "Sweep complete",
        description: `${result.checked} checked · ${result.confirmed} confirmed · ${result.refunded} refunded`,
      });
    },
    onError: (err) => toast({ title: "Sweep failed", description: getApiError(err), variant: "destructive" }),
  });

  const reconcileOne = useMutation({
    mutationFn: async (txId: string) => {
      await api.post(`/admin/reconciliation/transactions/${txId}/reconcile`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "reconciliation"] });
      toast({ title: "Transaction reconciled" });
    },
    onError: (err) => toast({ title: "Failed", description: getApiError(err), variant: "destructive" }),
  });

  const unresolvedRows = unresolved.data ?? [];
  const recordRows = records.data?.data ?? [];
  const total = records.data?.meta?.total ?? 0;
  const maxPage = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">Reconciliation</h1>
          <p className="text-sm text-muted-foreground">Resolve ambiguous transactions against provider truth — no blind refunds.</p>
        </div>
        <Button onClick={() => runSweep.mutate()} disabled={runSweep.isPending}>
          {runSweep.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCcw className="mr-2 h-4 w-4" />}
          Run sweep now
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldAlert className="h-4 w-4 text-amber-500" />
            Unresolved transactions ({unresolvedRows.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {unresolved.isLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : unresolvedRows.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">Nothing unresolved — all clear.</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Reference</TableHead><TableHead>Service</TableHead><TableHead>Status</TableHead>
                  <TableHead>Amount</TableHead><TableHead>Provider ref</TableHead><TableHead>Age</TableHead><TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {unresolvedRows.map((tx) => {
                  const ageHours = Math.floor((Date.now() - new Date(tx.createdAt).getTime()) / 3_600_000);
                  return (
                    <TableRow key={tx.id}>
                      <TableCell className="font-mono text-xs">{tx.internalReference}</TableCell>
                      <TableCell><Badge variant="secondary">{tx.serviceType}</Badge></TableCell>
                      <TableCell>
                        <Badge variant={tx.status === "UNKNOWN" ? "warning" : "info"}>{tx.status}</Badge>
                      </TableCell>
                      <TableCell>{formatNaira(tx.amount)}</TableCell>
                      <TableCell className="font-mono text-xs">{tx.providerReference ?? "—"}</TableCell>
                      <TableCell>{ageHours < 1 ? "<1h" : `${ageHours}h`}</TableCell>
                      <TableCell>
                        <Button size="sm" variant="outline" disabled={reconcileOne.isPending} onClick={() => reconcileOne.mutate(tx.id)}>
                          Reconcile
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Reconciliation history</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead><TableHead>Previous</TableHead><TableHead>Provider</TableHead><TableHead>Action</TableHead><TableHead>Detail</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {records.isLoading ? (
                <TableRow><TableCell colSpan={5} className="py-8 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" /></TableCell></TableRow>
              ) : recordRows.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="py-8 text-center text-muted-foreground">No reconciliation activity yet.</TableCell></TableRow>
              ) : (
                recordRows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="whitespace-nowrap">{formatDate(r.createdAt)}</TableCell>
                    <TableCell><Badge variant="secondary">{r.previousStatus}</Badge></TableCell>
                    <TableCell>{r.providerStatus ?? "—"}</TableCell>
                    <TableCell><Badge variant={actionVariant(r.actionTaken)}>{r.actionTaken}</Badge></TableCell>
                    <TableCell className="max-w-[260px] truncate text-xs text-muted-foreground">
                      {r.metadata ? JSON.stringify(r.metadata) : "—"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          {total > limit && (
            <div className="flex items-center justify-end gap-2 p-4">
              <Button variant="outline" size="icon" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm text-muted-foreground">Page {page} of {maxPage}</span>
              <Button variant="outline" size="icon" aria-label="Next page" disabled={page >= maxPage} onClick={() => setPage((p) => p + 1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
