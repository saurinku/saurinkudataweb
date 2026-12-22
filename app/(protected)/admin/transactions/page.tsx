"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRightLeft, Loader2, ChevronLeft, ChevronRight, ReceiptText, Search } from "lucide-react";
import { api } from "@/lib/api";
import { formatNaira, formatDate } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

function statusVariant(status: string) {
  switch (status) {
    case "SUCCESS": return "success" as const;
    case "FAILED": return "destructive" as const;
    case "PENDING": return "warning" as const;
    case "UNKNOWN": return "warning" as const;
    case "PROCESSING": return "info" as const;
    default: return "secondary" as const;
  }
}

/** UNKNOWN means the provider is still being checked, so show Pending. */
function statusLabel(status: string) {
  switch (status) {
    case "SUCCESS": return "Successful";
    case "FAILED": return "Failed";
    case "PENDING": return "Pending";
    case "PROCESSING": return "Processing";
    case "UNKNOWN": return "Pending";
    default: return status;
  }
}

export default function AdminTransactionsPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string>("");
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const limit = 20;

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "transactions", page, status, search],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (status) params.set("status", status);
      if (search) params.set("search", search);
      const { data } = await api.get(`/admin/transactions?${params}`);
      return data;
    },
  });

  const transactions = data?.data ?? [];
  const meta = data?.meta;

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setSearch(searchInput);
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <ArrowRightLeft className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">All Transactions</h1>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <form onSubmit={handleSearch} className="flex gap-2 flex-1">
          <Input placeholder="Search by reference…" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} className="flex-1" />
          <Button type="submit" size="icon" variant="outline" aria-label="Search"><Search className="h-4 w-4" /></Button>
        </form>
        <Select value={status} onValueChange={(val) => { setStatus(val === "ALL" ? "" : val); setPage(1); }}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Status</SelectItem>
            <SelectItem value="SUCCESS">Success</SelectItem>
            <SelectItem value="FAILED">Failed</SelectItem>
            <SelectItem value="PENDING">Pending</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : transactions.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">No transactions found</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Reference</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Receipt</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.map((tx: Record<string, unknown>) => (
                  <TableRow key={tx.id as string}>
                    <TableCell className="font-mono text-xs">{(tx.internalReference as string) ?? (tx.id as string)?.slice(0, 8)}</TableCell>
                    <TableCell className="font-medium">{tx.description as string}</TableCell>
                    <TableCell className={tx.direction === "CREDIT" ? "text-emerald-600" : "text-red-600"}>
                      {tx.direction === "CREDIT" ? "+" : "-"}{formatNaira(tx.amount as number)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{tx.serviceType as string}</TableCell>
                    <TableCell><Badge variant={statusVariant(tx.status as string)}>{statusLabel(tx.status as string)}</Badge></TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(tx.createdAt as string)}</TableCell>
                    <TableCell className="text-right">
                      <Link
                        href={`/transactions/${tx.id as string}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        <ReceiptText className="h-3.5 w-3.5" /> Receipt
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {meta && meta.total > limit && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {(page - 1) * limit + 1}–{Math.min(page * limit, meta.total)} of {meta.total}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              <ChevronLeft className="h-4 w-4" /> Previous
            </Button>
            <Button variant="outline" size="sm" disabled={!meta.hasNext} onClick={() => setPage(page + 1)}>
              Next <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
