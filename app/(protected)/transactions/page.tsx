"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  ArrowDownLeft,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Search,
  Inbox,
  ArrowRightLeft,
  ReceiptText,
} from "lucide-react";
import { api, getApiError } from "@/lib/api";
import { toast } from "@/components/ui/use-toast";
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
    case "PROCESSING": return "info" as const;
    case "UNKNOWN": return "warning" as const;
    default: return "secondary" as const;
  }
}

/** A transaction still being confirmed with the provider reads as Pending. */
function statusLabel(status: string) {
  switch (status) {
    case "SUCCESS": return "Successful";
    case "FAILED": return "Failed";
    case "PENDING": return "Pending";
    case "PROCESSING": return "Processing";
    case "UNKNOWN": return "Pending";
    case "REFUNDED": return "Refunded";
    case "REVERSED": return "Reversed";
    default: return status;
  }
}

const serviceIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  AIRTIME: SmartphoneIcon,
  DATA: WifiIcon,
  CABLE: TvIcon,
  ELECTRICITY: ZapIcon,
};

function SmartphoneIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect width="14" height="20" x="5" y="2" rx="2" ry="2" />
      <path d="M12 18h.01" />
    </svg>
  );
}
function WifiIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 20h.01" />
      <path d="M2 8.82a15 15 0 0 1 20 0" />
      <path d="M5 12.859a10 10 0 0 1 14 0" />
      <path d="M8.5 16.429a5 5 0 0 1 7 0" />
    </svg>
  );
}
function TvIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect width="20" height="15" x="2" y="7" rx="2" ry="2" />
      <polyline points="17 2 12 7 7 2" />
    </svg>
  );
}
function ZapIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z" />
    </svg>
  );
}

export default function TransactionsPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string>("");
  const [serviceType, setServiceType] = useState<string>("");
  const [search, setSearch] = useState<string>("");
  const [searchInput, setSearchInput] = useState<string>("");
  const limit = 15;

  const { data, isLoading, error } = useQuery({
    queryKey: ["transactions", page, status, serviceType, search],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (status) params.set("status", status);
      if (serviceType) params.set("serviceType", serviceType);
      if (search) params.set("search", search);
      const { data } = await api.get(`/transactions?${params}`);
      return data;
    },
  });

  useEffect(() => {
    if (error) toast({ title: "Couldn't load transactions", description: getApiError(error), variant: "destructive" });
  }, [error]);

  const transactions = data?.data ?? [];
  const meta = data?.meta;

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setSearch(searchInput);
    setPage(1);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* Header */}
      <div className="flex items-center gap-4">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
          <ArrowRightLeft className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Transactions</h1>
          <p className="text-sm text-muted-foreground">Every purchase, refund and bonus in one place</p>
        </div>
      </div>

      {/* Filters */}
      <Card className="border-border/70">
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <form onSubmit={handleSearch} className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search transactions..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="pl-10"
              />
            </form>

            <Select value={status || "ALL"} onValueChange={(val) => { setStatus(val === "ALL" ? "" : val); setPage(1); }}>
              <SelectTrigger className="w-full sm:w-[160px]">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Status</SelectItem>
                <SelectItem value="SUCCESS">Success</SelectItem>
                <SelectItem value="FAILED">Failed</SelectItem>
                <SelectItem value="PENDING">Pending</SelectItem>
                <SelectItem value="PROCESSING">Processing</SelectItem>
              </SelectContent>
            </Select>

            <Select value={serviceType || "ALL"} onValueChange={(val) => { setServiceType(val === "ALL" ? "" : val); setPage(1); }}>
              <SelectTrigger className="w-full sm:w-[160px]">
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Types</SelectItem>
                <SelectItem value="AIRTIME">Airtime</SelectItem>
                <SelectItem value="DATA">Data</SelectItem>
                <SelectItem value="CABLE">Cable</SelectItem>
                <SelectItem value="ELECTRICITY">Electricity</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="border-border/70">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : transactions.length === 0 ? (
            <div className="flex flex-col items-center py-14 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
                <Inbox className="h-5 w-5 text-muted-foreground" />
              </span>
              <p className="mt-4 font-medium">No transactions found</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {status || serviceType || search
                  ? "Try adjusting your filters or search."
                  : "Your purchases, refunds and bonuses will show here."}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Description</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Receipt</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.map((tx: Record<string, unknown>) => {
                  const ServiceIcon = serviceIcons[tx.serviceType as string];
                  return (
                    <TableRow key={tx.id as string}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                              tx.direction === "CREDIT"
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                            }`}
                          >
                            {tx.direction === "CREDIT" ? (
                              <ArrowDownLeft className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <span className="font-medium">{tx.description as string}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {ServiceIcon ? (
                          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                            <ServiceIcon className="h-3.5 w-3.5" />
                            {tx.serviceType as string}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">{tx.serviceType as string}</span>
                        )}
                      </TableCell>
                      <TableCell
                        className={`font-semibold ${
                          tx.direction === "CREDIT"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {tx.direction === "CREDIT" ? "+" : "−"}
                        {formatNaira(tx.amount as number)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusVariant(tx.status as string)}>{statusLabel(tx.status as string)}</Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{formatDate(tx.createdAt as string)}</TableCell>
                      <TableCell className="text-right">
                        <Link
                          href={`/transactions/${tx.id as string}`}
                          className="inline-flex items-center gap-1.5 text-sm font-medium text-sky-600 hover:underline dark:text-sky-400"
                        >
                          <ReceiptText className="h-4 w-4" /> View
                        </Link>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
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
