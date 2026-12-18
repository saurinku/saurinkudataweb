"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Download } from "lucide-react";
import { api, getApiError } from "@/lib/api";
import { formatNaira, formatDate } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/components/ui/use-toast";

interface SummaryRow { serviceType: string; count: number; volume: number; successful: number; failed: number; successRate: number | null; }
interface DailyRow { day: string; count: number; volume: number; successful: number; failed: number; }

export default function AdminReportsPage() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [serviceType, setServiceType] = useState("");
  const [downloading, setDownloading] = useState<string | null>(null);

  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  if (serviceType) params.set("serviceType", serviceType);
  const qs = params.toString() ? `?${params.toString()}` : "";

  const summary = useQuery({
    queryKey: ["admin", "reports", "summary", from, to, serviceType],
    queryFn: async () => {
      const { data } = await api.get(`/admin/reports/summary${qs}`);
      return data.data as { byService: SummaryRow[]; refunds: number; fundingFees: { totalKobo: number; count: number; grossKobo: number; creditedKobo: number }; users: { total: number; new: number } };
    },
  });

  const daily = useQuery({
    queryKey: ["admin", "reports", "daily", from, to, serviceType],
    queryFn: async () => {
      const { data } = await api.get(`/admin/reports/daily${qs}`);
      return data.data as DailyRow[];
    },
  });

  async function download(kind: "transactions" | "ledger") {
    setDownloading(kind);
    try {
      const response = await api.get(`/admin/reports/${kind}/export${qs}`, { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([response.data as BlobPart], { type: "text/csv" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `${kind}-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast({ title: "Export downloaded" });
    } catch (error) {
      toast({ title: "Export failed", description: getApiError(error), variant: "destructive" });
    } finally {
      setDownloading(null);
    }
  }

  const byService = summary.data?.byService ?? [];
  const dailyRows = (daily.data ?? []).slice().reverse(); // oldest first for a quick scan
  const maxVolume = Math.max(1, ...dailyRows.map((d) => d.volume));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">Reports</h1>
          <p className="text-sm text-muted-foreground">Transaction, revenue and refund analytics with CSV export.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={downloading !== null} onClick={() => download("transactions")}>
            {downloading === "transactions" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
            Transactions CSV
          </Button>
          <Button variant="outline" size="sm" disabled={downloading !== null} onClick={() => download("ledger")}>
            {downloading === "ledger" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
            Ledger CSV
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div>
          <label className="mb-1 block text-xs text-muted-foreground">From</label>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-[170px]" />
        </div>
        <div>
          <label className="mb-1 block text-xs text-muted-foreground">To</label>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-[170px]" />
        </div>
        <div>
          <label className="mb-1 block text-xs text-muted-foreground">Service</label>
          <Select value={serviceType} onValueChange={(v) => setServiceType(v === "ALL" ? "" : v)}>
            <SelectTrigger className="w-[150px]"><SelectValue placeholder="All services" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All services</SelectItem>
              <SelectItem value="AIRTIME">Airtime</SelectItem>
              <SelectItem value="DATA">Data</SelectItem>
              <SelectItem value="CABLE">Cable</SelectItem>
              <SelectItem value="ELECTRICITY">Electricity</SelectItem>
              <SelectItem value="WALLET_FUNDING">Wallet funding</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader><CardTitle className="text-sm text-muted-foreground">Refunds (filtered)</CardTitle></CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatNaira(summary.data?.refunds ?? 0)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm text-muted-foreground">Funding fee revenue (filtered)</CardTitle></CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatNaira(summary.data?.fundingFees.totalKobo ?? 0)}</p>
            <p className="text-xs text-muted-foreground">
              From {summary.data?.fundingFees.count ?? 0} funded wallet top-ups
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm text-muted-foreground">Total users</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold">{summary.data?.users.total ?? "—"}</p></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm text-muted-foreground">New users (from start date)</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold">{summary.data?.users.new ?? "—"}</p></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">By service</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Service</TableHead><TableHead>Count</TableHead><TableHead>Volume</TableHead>
                <TableHead>Successful</TableHead><TableHead>Failed</TableHead><TableHead>Success rate</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {byService.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">No transactions in this period.</TableCell></TableRow>
              ) : (
                byService.map((s) => (
                  <TableRow key={s.serviceType}>
                    <TableCell className="font-medium">{s.serviceType}</TableCell>
                    <TableCell>{s.count}</TableCell>
                    <TableCell>{formatNaira(s.volume)}</TableCell>
                    <TableCell className="text-green-600">{s.successful}</TableCell>
                    <TableCell className="text-destructive">{s.failed}</TableCell>
                    <TableCell>{s.successRate === null ? "—" : `${s.successRate}%`}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Daily volume (most recent first)</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Day</TableHead><TableHead>Count</TableHead><TableHead>Volume</TableHead><TableHead>Success / Failed</TableHead><TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {daily.isLoading ? (
                <TableRow><TableCell colSpan={5} className="py-8 text-center"><Loader2 className="h-5 w-5 animate-spin mx-auto text-muted-foreground" /></TableCell></TableRow>
              ) : dailyRows.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="py-8 text-center text-muted-foreground">No data.</TableCell></TableRow>
              ) : (
                dailyRows.map((d) => (
                  <TableRow key={d.day}>
                    <TableCell>{formatDate(d.day)}</TableCell>
                    <TableCell>{d.count}</TableCell>
                    <TableCell>{formatNaira(d.volume)}</TableCell>
                    <TableCell><span className="text-green-600">{d.successful}</span> / <span className="text-destructive">{d.failed}</span></TableCell>
                    <TableCell className="w-[30%]">
                      <div className="h-2 rounded bg-muted">
                        <div className="h-2 rounded bg-primary" style={{ width: `${Math.round((d.volume / maxVolume) * 100)}%` }} />
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
