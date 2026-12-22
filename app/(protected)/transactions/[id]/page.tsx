"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Check, CheckCircle2, Clock, Copy, Download, Loader2, Share2, XCircle } from "lucide-react";
import { api, getApiError } from "@/lib/api";
import { buildReceiptPdf } from "@/lib/receipt-pdf";
import { toast } from "@/components/ui/use-toast";
import { formatNaira, formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type Receipt = {
  id: string;
  internalReference: string;
  providerReference: string | null;
  serviceType: string;
  status: string;
  amount: number;
  fee: number;
  discount: number;
  totalAmount: number;
  createdAt: string;
  completedAt: string | null;
  failureReason: string | null;
  metadata: Record<string, unknown> | null;
  ledger: { direction: string; amount: number; balanceAfter: number; balanceBefore: number } | null;
};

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

function serviceLabel(serviceType: string) {
  switch (serviceType) {
    case "AIRTIME": return "Airtime";
    case "DATA": return "Data";
    case "CABLE": return "Cable TV";
    case "ELECTRICITY": return "Electricity";
    case "EDUCATION": return "Education";
    case "INSURANCE": return "Insurance";
    default: return serviceType;
  }
}

/** One-line provider summary, e.g. "MTN 200 Airtime VTU topup with 09132252597". */
function providerLine(tx: Receipt) {
  const meta = (tx.metadata ?? {}) as Record<string, unknown>;
  const text = (key: string) => (meta[key] === undefined || meta[key] === null ? "" : String(meta[key]));
  const faceValue = Math.round(tx.amount / 100);

  switch (tx.serviceType) {
    case "AIRTIME":
      return `${text("networkCode")} ${faceValue} Airtime VTU topup with ${text("phoneNumber")}`.replace(/\s+/g, " ").trim();
    case "DATA":
      return `${text("networkCode")} ${text("planName")} Data topup with ${text("phoneNumber")}`.replace(/\s+/g, " ").trim();
    case "CABLE":
      return `${text("cableProviderCode")} ${text("planName")} for ${text("smartcardNumber")}`.replace(/\s+/g, " ").trim();
    case "ELECTRICITY":
      return `${text("discoCode")} ${text("meterType")} meter ${text("meterNumber")}`.replace(/\s+/g, " ").trim();
    default:
      return text("networkCode") || text("provider") || serviceLabel(tx.serviceType);
  }
}

function walletLine(tx: Receipt) {
  return tx.ledger?.direction === "CREDIT" ? "Wallet credit" : "Wallet debit";
}

function receiptRows(tx: Receipt): Array<[string, string]> {
  const rows: Array<[string, string]> = [
    ["Transaction ID", tx.id],
    ["Provider", providerLine(tx)],
    ["Service", serviceLabel(tx.serviceType)],
    ["Details", walletLine(tx)],
    ["Amount", formatNaira(tx.totalAmount)],
  ];
  if (tx.fee > 0) rows.push(["Service fee", formatNaira(tx.fee)]);
  if (tx.discount > 0) rows.push(["Discount", `−${formatNaira(tx.discount)}`]);
  rows.push(["New Balance", tx.ledger ? formatNaira(tx.ledger.balanceAfter) : "—"]);
  rows.push(["Status", statusLabel(tx.status)]);
  rows.push(["Reference", tx.internalReference]);
  if (tx.providerReference) rows.push(["Provider reference", tx.providerReference]);
  rows.push(["Date", formatDate(tx.createdAt)]);
  if (tx.completedAt) rows.push(["Completed", formatDate(tx.completedAt)]);
  return rows;
}

/** Statuses that can still change, so a shared receipt never shows a stale one. */
function isUnsettled(status?: string) {
  return Boolean(status && ["PENDING", "PROCESSING", "UNKNOWN"].includes(status));
}

export default function TransactionReceiptPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const [copied, setCopied] = useState(false);
  const [pdfBusy, setPdfBusy] = useState<"share" | "download" | null>(null);

  const { data: transaction, isLoading, error, isFetching } = useQuery({
    queryKey: ["transaction-receipt", id],
    queryFn: async () => {
      const { data } = await api.get<{ data: Receipt }>(`/transactions/${id}/receipt`);
      return data.data;
    },
    enabled: Boolean(id),
    // An unsettled transaction can still succeed or fail, so keep the receipt current.
    refetchInterval: (query) => (isUnsettled(query.state.data?.status) ? 5000 : false),
  });

  async function copyReference() {
    if (!transaction) return;
    try {
      await navigator.clipboard.writeText(transaction.internalReference);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast({ title: "Reference copied", description: transaction.internalReference, variant: "success" });
    } catch {
      toast({ title: "Couldn't copy", description: "Please select and copy the reference manually.", variant: "destructive" });
    }
  }

  /** Build the receipt as a PDF file named after the transaction reference. */
  async function receiptPdf() {
    if (!transaction) throw new Error("Receipt not loaded");
    const blob = await buildReceiptPdf({
      brand: "SaurinkuData",
      subtitle: "Transaction receipt",
      amount: formatNaira(transaction.totalAmount),
      status: statusLabel(transaction.status),
      tone: transaction.status === "SUCCESS" ? "success" : transaction.status === "FAILED" ? "danger" : "pending",
      rows: receiptRows(transaction),
      footer: [
        "Keep this receipt for your records.",
        "Need help? Contact support with the reference above.",
      ],
    });
    return new File([blob], `SaurinkuData-receipt-${transaction.internalReference}.pdf`, { type: "application/pdf" });
  }

  function saveFile(file: File) {
    const url = URL.createObjectURL(file);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = file.name;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  async function downloadReceipt() {
    if (!transaction) return;
    setPdfBusy("download");
    try {
      saveFile(await receiptPdf());
      toast({ title: "Receipt PDF saved", description: "The receipt was downloaded as a PDF file.", variant: "success" });
    } catch (err) {
      toast({
        title: "Couldn't create the receipt PDF",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setPdfBusy(null);
    }
  }

  async function shareReceipt() {
    if (!transaction) return;
    setPdfBusy("share");
    try {
      const file = await receiptPdf();
      if (typeof navigator !== "undefined" && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: file.name });
        return;
      }
      // This browser can't attach a file to its share sheet — save the PDF instead.
      saveFile(file);
      toast({ title: "Receipt PDF saved", description: "Sharing PDFs isn't available here, so the file was downloaded.", variant: "success" });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return; // share sheet dismissed
      toast({
        title: "Couldn't share the receipt",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setPdfBusy(null);
    }
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !transaction) {
    return (
      <div className="mx-auto max-w-md space-y-6 py-16 text-center">
        <p className="font-medium">Couldn't load this receipt</p>
        <p className="text-sm text-muted-foreground">{error ? getApiError(error) : "Transaction not found"}</p>
        <Button asChild variant="outline">
          <Link href="/transactions">
            <ArrowLeft className="h-4 w-4" /> Back to transactions
          </Link>
        </Button>
      </div>
    );
  }

  const rows = receiptRows(transaction);

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="flex items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/transactions">
            <ArrowLeft className="h-4 w-4" /> Transactions
          </Link>
        </Button>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={copyReference} disabled={pdfBusy !== null}>
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} Copy
          </Button>
          <Button variant="outline" size="sm" onClick={downloadReceipt} disabled={pdfBusy !== null}>
            {pdfBusy === "download" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} PDF
          </Button>
          <Button size="sm" onClick={shareReceipt} disabled={pdfBusy !== null}>
            {pdfBusy === "share" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />} Share
          </Button>
        </div>
      </div>

      <Card className="border-border/70 shadow-md shadow-black/[0.03]">
        <CardContent className="p-7">
          {/* Brand */}
          <div className="flex flex-col items-center text-center">
            <p className="text-lg font-bold tracking-tight">
              Saurinku<span className="gradient-text">Data</span>
            </p>
            <p className="mt-1 text-xs uppercase tracking-widest text-muted-foreground">Transaction receipt</p>
          </div>

          {/* Amount + status */}
          <div className="mt-6 flex flex-col items-center text-center">
            <span
              className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
                transaction.status === "SUCCESS"
                  ? "bg-emerald-500/10 text-emerald-500"
                  : transaction.status === "FAILED"
                    ? "bg-rose-500/10 text-rose-500"
                    : "bg-amber-500/10 text-amber-500"
              }`}
            >
              {transaction.status === "SUCCESS" ? (
                <CheckCircle2 className="h-6 w-6" />
              ) : transaction.status === "FAILED" ? (
                <XCircle className="h-6 w-6" />
              ) : (
                <Clock className="h-6 w-6" />
              )}
            </span>
            <p className="mt-3 text-3xl font-bold tracking-tight tabular-nums">{formatNaira(transaction.totalAmount)}</p>
            <Badge variant={statusVariant(transaction.status)} className="mt-2">
              {statusLabel(transaction.status)}
            </Badge>
            {isUnsettled(transaction.status) && (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Loader2 className={`h-3 w-3 ${isFetching ? "animate-spin" : ""}`} />
                Waiting for the provider — this receipt updates automatically.
              </p>
            )}
          </div>

          <div className="my-6 border-t border-dashed border-border" />

          {/* Details */}
          <dl className="space-y-3 text-sm">
            {rows.map(([label, value]) => (
              <div key={label} className="flex items-start justify-between gap-4">
                <dt className="shrink-0 text-muted-foreground">{label}</dt>
                <dd className={label.includes("ID") || label === "Reference" ? "break-all text-right font-mono text-xs" : "text-right font-medium"}>
                  {value || "—"}
                </dd>
              </div>
            ))}
          </dl>

          {transaction.failureReason && (
            <p className="mt-5 rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {transaction.failureReason}
            </p>
          )}

          <p className="mt-6 text-center text-[11px] leading-relaxed text-muted-foreground">
            Keep this receipt for your records. Need help? Contact support with the reference above.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
