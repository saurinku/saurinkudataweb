"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Loader2,
  Ticket,
  Copy,
  Check,
  Download,
  ChevronDown,
  ChevronUp,
  Upload,
  Trash2,
  Layers,
  FileDown,
} from "lucide-react";
import { api, getApiError } from "@/lib/api";
import { formatNaira, formatDate } from "@/lib/utils";
import {
  buildCouponPdf,
  DEFAULT_COUPON_GUIDE,
  SAURINKU_PDF_BRAND,
  type CouponPdfBrand,
} from "@/lib/coupon-pdf";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/use-toast";

interface CouponRow {
  id: string;
  code: string;
  amountKobo: number;
  status: "ACTIVE" | "REDEEMED" | "VOID" | string;
  kind: "FREE" | "PURCHASED" | string;
  batchId: string | null;
  eventName: string | null;
  assignedUserEmail: string | null;
  assignedUserName: string | null;
  createdByEmail: string;
  createdByRole: string | null;
  redeemedByEmail: string | null;
  redeemedAt: string | null;
  expiresAt: string | null;
  note: string | null;
  createdAt: string;
}

interface BulkResult {
  batchId: string;
  eventName: string;
  coupons: CouponRow[];
}

interface CouponReportDaily {
  date: string;
  created: number;
  createdValueKobo: number;
  redeemed: number;
  redeemedValueKobo: number;
}

interface CouponReport {
  range: { from: string | null; to: string | null };
  totals: {
    total: number;
    totalValueKobo: number;
    active: number;
    activeValueKobo: number;
    redeemed: number;
    redeemedValueKobo: number;
    void: number;
    expired: number;
    free: number;
    freeValueKobo: number;
    purchased: number;
    purchasedValueKobo: number;
  };
  daily: CouponReportDaily[];
}

interface PdfSettings {
  mode: "saurinku" | "custom";
  name: string;
  tagline: string;
  color: string;
  website: string;
  phone: string;
  logoDataUrl: string | null;
  layout: "one" | "four" | "twelve" | "twentyfour" | "fortyeight";
  guide: string;
}

const PDF_SETTINGS_KEY = "saurinku.couponPdfSettings";

const DEFAULT_PDF_SETTINGS: PdfSettings = {
  mode: "saurinku",
  name: SAURINKU_PDF_BRAND.name,
  tagline: SAURINKU_PDF_BRAND.tagline,
  color: SAURINKU_PDF_BRAND.color,
  website: SAURINKU_PDF_BRAND.website ?? "",
  phone: "",
  logoDataUrl: null,
  layout: "fortyeight",
  guide: DEFAULT_COUPON_GUIDE.join("\n"),
};

function loadPdfSettings(): PdfSettings {
  if (typeof window === "undefined") return DEFAULT_PDF_SETTINGS;
  try {
    const raw = window.localStorage.getItem(PDF_SETTINGS_KEY);
    if (!raw) return DEFAULT_PDF_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<PdfSettings>;
    return {
      ...DEFAULT_PDF_SETTINGS,
      ...parsed,
      mode: parsed.mode === "custom" ? "custom" : "saurinku",
      layout:
        parsed.layout === "one"
          ? "one"
          : parsed.layout === "twelve"
            ? "twelve"
            : parsed.layout === "twentyfour"
              ? "twentyfour"
              : "fortyeight",
      guide: typeof parsed.guide === "string" && parsed.guide.trim() ? parsed.guide : DEFAULT_PDF_SETTINGS.guide,
    };
  } catch {
    return DEFAULT_PDF_SETTINGS;
  }
}

function slug(value: string): string {
  return value
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "coupons";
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

export default function AdminCouponsPage() {
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [kind, setKind] = useState<"FREE" | "PURCHASED">("FREE");
  const [expiresAt, setExpiresAt] = useState("");
  const [note, setNote] = useState("");
  const [customCode, setCustomCode] = useState("");
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  // Bulk event form
  const [eventName, setEventName] = useState("");
  const [quantity, setQuantity] = useState("10");
  const [bulkAmount, setBulkAmount] = useState("");
  const [bulkAmountMode, setBulkAmountMode] = useState<"FIXED" | "RANDOM" | "CHOICE">("FIXED");
  const [bulkMinAmount, setBulkMinAmount] = useState("");
  const [bulkMaxAmount, setBulkMaxAmount] = useState("");
  const [bulkAmounts, setBulkAmounts] = useState("");
  const [bulkKind, setBulkKind] = useState<"FREE" | "PURCHASED">("FREE");
  const [bulkExpiresAt, setBulkExpiresAt] = useState("");
  const [bulkPrefix, setBulkPrefix] = useState("");
  const [bulkCodes, setBulkCodes] = useState("");
  const [bulkNote, setBulkNote] = useState("");
  const [bulkResult, setBulkResult] = useState<BulkResult | null>(null);

  // Selection + PDF settings
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showBranding, setShowBranding] = useState(false);
  const [pdfBusy, setPdfBusy] = useState<string | null>(null);
  const [csvBusy, setCsvBusy] = useState(false);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [appliedFrom, setAppliedFrom] = useState("");
  const [appliedTo, setAppliedTo] = useState("");
  const [pdfSettings, setPdfSettings] = useState<PdfSettings>(DEFAULT_PDF_SETTINGS);

  useEffect(() => {
    setPdfSettings(loadPdfSettings());
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(PDF_SETTINGS_KEY, JSON.stringify(pdfSettings));
    } catch {
      // Storage may be full or blocked; the PDF still works for this session.
    }
  }, [pdfSettings]);

  const dateParams = useMemo(() => {
    const params: Record<string, string> = {};
    if (appliedFrom) params.from = appliedFrom;
    if (appliedTo) params.to = appliedTo;
    return params;
  }, [appliedFrom, appliedTo]);

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "coupons", appliedFrom, appliedTo],
    queryFn: async () => {
      const { data } = await api.get("/admin/coupons", { params: dateParams });
      return data.data as CouponRow[];
    },
  });

  const {
    data: report,
    isLoading: reportLoading,
    error: reportError,
  } = useQuery({
    queryKey: ["admin", "coupons", "report", appliedFrom, appliedTo],
    queryFn: async () => {
      const { data } = await api.get("/admin/coupons/report", { params: dateParams });
      return data.data as CouponReport;
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const amountValue = Number(amount);
      if (!Number.isFinite(amountValue) || amountValue <= 0) {
        throw new Error("Enter a coupon amount greater than zero.");
      }
      const { data } = await api.post("/admin/coupons", {
        amount: amountValue,
        userEmail: userEmail.trim() || undefined,
        kind,
        expiresAt: expiresAt.trim() || undefined,
        note: note.trim() || undefined,
        code: customCode.trim() || undefined,
      });
      return data.data as CouponRow;
    },
    onSuccess: (coupon) => {
      setCreatedCode(coupon.code);
      setAmount("");
      setUserEmail("");
      setExpiresAt("");
      setNote("");
      setCustomCode("");
      queryClient.invalidateQueries({ queryKey: ["admin", "coupons"] });
      toast({ title: "Coupon created", description: `Code: ${coupon.code}` });
    },
    onError: (err) =>
      toast({ title: "Could not create coupon", description: getApiError(err), variant: "destructive" }),
  });

  const bulkMutation = useMutation({
    mutationFn: async () => {
      const customCodes = bulkCodes
        .split(/[\s,;]+/)
        .map((value) => value.trim().toUpperCase())
        .filter(Boolean);
      const qty = customCodes.length || Math.trunc(Number(quantity));
      if (!Number.isFinite(qty) || qty < 1 || qty > 500) {
        throw new Error("Quantity must be between 1 and 500.");
      }
      if (!eventName.trim()) {
        throw new Error("Enter the event name.");
      }
      const payload: Record<string, unknown> = {
        quantity: qty,
        eventName: eventName.trim(),
        kind: bulkKind,
        amountMode: bulkAmountMode,
        expiresAt: bulkExpiresAt.trim() || undefined,
        prefix: customCodes.length ? undefined : bulkPrefix.trim() || undefined,
        codes: customCodes.length ? customCodes : undefined,
        note: bulkNote.trim() || undefined,
      };
      if (bulkAmountMode === "FIXED") {
        const value = Number(bulkAmount);
        if (!Number.isFinite(value) || value <= 0) {
          throw new Error("Enter a coupon amount greater than zero.");
        }
        payload.amount = value;
      } else if (bulkAmountMode === "RANDOM") {
        const min = Number(bulkMinAmount);
        const max = Number(bulkMaxAmount);
        if (!Number.isFinite(min) || min <= 0 || !Number.isFinite(max) || max <= 0) {
          throw new Error("Enter a minimum and a maximum amount greater than zero.");
        }
        if (min > max) {
          throw new Error("Minimum amount must not be more than the maximum amount.");
        }
        payload.minAmount = Math.round(min);
        payload.maxAmount = Math.round(max);
      } else {
        const list = bulkAmounts
          .split(/[\s,;]+/)
          .map((v) => Number(v))
          .filter((v) => Number.isFinite(v));
        if (!list.length || list.some((v) => v <= 0)) {
          throw new Error("Enter amounts separated by commas, for example 100, 200, 500.");
        }
        if (list.length > 100) {
          throw new Error("Add 100 amounts or less.");
        }
        payload.amounts = list.map((v) => Math.round(v));
      }
      const { data } = await api.post("/admin/coupons/bulk", payload);
      return data.data as BulkResult;
    },
    onSuccess: (result) => {
      setBulkResult(result);
      setSelectedIds(new Set(result.coupons.map((c) => c.id)));
      setBulkAmount("");
      setBulkMinAmount("");
      setBulkMaxAmount("");
      setBulkAmounts("");
      setQuantity("10");
      setBulkPrefix("");
      setBulkCodes("");
      setBulkNote("");
      setBulkExpiresAt("");
      setEventName("");
      queryClient.invalidateQueries({ queryKey: ["admin", "coupons"] });
      toast({
        title: "Event coupons created",
        description: `${result.coupons.length} coupons created for ${result.eventName}.`,
      });
    },
    onError: (err) =>
      toast({ title: "Could not create event coupons", description: getApiError(err), variant: "destructive" }),
  });

  const voidMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.post(`/admin/coupons/${id}/void`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "coupons"] });
      toast({ title: "Coupon voided" });
    },
    onError: (err) =>
      toast({ title: "Could not void coupon", description: getApiError(err), variant: "destructive" }),
  });

  const expireMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.post(`/admin/coupons/${id}/expire`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "coupons"] });
      toast({ title: "Coupon expired" });
    },
    onError: (err) =>
      toast({ title: "Could not expire coupon", description: getApiError(err), variant: "destructive" }),
  });

  const voidBatchMutation = useMutation({
    mutationFn: async (batchId: string) => {
      const { data } = await api.post(`/admin/coupons/batch/${batchId}/void`);
      return (data?.message as string | undefined) ?? "Batch voided";
    },
    onSuccess: (message) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "coupons"] });
      toast({ title: message });
    },
    onError: (err) =>
      toast({ title: "Could not void batch", description: getApiError(err), variant: "destructive" }),
  });

  async function downloadCsv() {
    setCsvBusy(true);
    try {
      const res = await api.get("/admin/coupons/export", { params: dateParams, responseType: "blob" });
      const blob = new Blob([res.data], { type: "text/csv;charset=utf-8" });
      const file = new File([blob], `SaurinkuData-coupons-${new Date().toISOString().slice(0, 10)}.csv`, {
        type: "text/csv",
      });
      saveFile(file);
      toast({ title: "Coupon history CSV saved" });
    } catch (err) {
      toast({
        title: "Could not download the CSV",
        description: getApiError(err),
        variant: "destructive",
      });
    } finally {
      setCsvBusy(false);
    }
  }

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      toast({ title: "Could not copy", variant: "destructive" });
    }
  };

  const coupons = useMemo(() => data ?? [], [data]);
  const selectedCoupons = useMemo(
    () => coupons.filter((c) => selectedIds.has(c.id)),
    [coupons, selectedIds],
  );
  const allSelected = coupons.length > 0 && coupons.every((c) => selectedIds.has(c.id));

  function toggleOne(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(coupons.map((c) => c.id)));
    }
  }

  async function downloadPdf(list: CouponRow[], fileLabel: string) {
    if (!list.length) {
      toast({ title: "Select at least one coupon", variant: "destructive" });
      return;
    }
    setPdfBusy(fileLabel);
    try {
      const brand: CouponPdfBrand = {
        mode: pdfSettings.mode,
        name: pdfSettings.mode === "custom" ? pdfSettings.name : SAURINKU_PDF_BRAND.name,
        tagline: pdfSettings.mode === "custom" ? pdfSettings.tagline : SAURINKU_PDF_BRAND.tagline,
        color: pdfSettings.color || SAURINKU_PDF_BRAND.color,
        website: pdfSettings.mode === "custom" ? pdfSettings.website : SAURINKU_PDF_BRAND.website,
        phone: pdfSettings.mode === "custom" ? pdfSettings.phone : "",
        logoDataUrl: pdfSettings.mode === "custom" ? pdfSettings.logoDataUrl : null,
      };
      const blob = await buildCouponPdf({
        coupons: list.map((c) => ({
          code: c.code,
          amountKobo: c.amountKobo,
          kind: c.kind,
          expiresAt: c.expiresAt,
          eventName: c.eventName,
          note: c.note,
        })),
        brand,
        guide: pdfSettings.guide.split("\n").map((g) => g.trim()).filter(Boolean),
        layout: pdfSettings.layout,
        title: list[0]?.eventName ?? undefined,
      });
      const eventLabel = list[0]?.eventName ? `-${slug(list[0].eventName)}` : "";
      const file = new File([blob], `SaurinkuData-coupons${eventLabel}-${slug(fileLabel)}.pdf`, {
        type: "application/pdf",
      });
      saveFile(file);
      toast({
        title: "Coupon PDF saved",
        description: `${list.length} coupon${list.length === 1 ? "" : "s"} downloaded as a PDF.`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Could not create the coupon PDF",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setPdfBusy(null);
    }
  }

  async function onLogoPick(file: File | null) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Choose an image file", variant: "destructive" });
      return;
    }
    if (file.size > 1.5 * 1024 * 1024) {
      toast({ title: "Logo is too big", description: "Use an image under 1.5 MB.", variant: "destructive" });
      return;
    }
    const reader = new FileReader();
    reader.onload = () =>
      setPdfSettings((prev) => ({ ...prev, logoDataUrl: typeof reader.result === "string" ? reader.result : null }));
    reader.onerror = () => toast({ title: "Could not read the logo file", variant: "destructive" });
    reader.readAsDataURL(file);
  }

  const customMode = pdfSettings.mode === "custom";

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex items-center gap-3">
        <Ticket className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Funding Coupons</h1>
          <p className="text-sm text-muted-foreground">
            Create single or event batch coupons, then download printable branded PDFs with redeem steps. The creator is recorded.
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Single coupon */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Create single coupon</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="couponAmount">Amount (₦)</Label>
                <Input
                  id="couponAmount"
                  inputMode="decimal"
                  placeholder="1000"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="couponEmail">Customer email (optional)</Label>
                <Input
                  id="couponEmail"
                  type="email"
                  placeholder="customer@email.com — empty = any user"
                  value={userEmail}
                  onChange={(e) => setUserEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="couponKind">Coupon type</Label>
                <select
                  id="couponKind"
                  value={kind}
                  onChange={(e) => setKind(e.target.value as "FREE" | "PURCHASED")}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="FREE">Free (given by admin)</option>
                  <option value="PURCHASED">Purchased</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="couponExpiry">Expiry date (optional)</Label>
                <Input
                  id="couponExpiry"
                  type="date"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="couponCode">Custom code (optional)</Label>
                <Input
                  id="couponCode"
                  placeholder="Auto-generated when empty"
                  value={customCode}
                  onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="couponNote">Note (optional)</Label>
                <Input
                  id="couponNote"
                  placeholder="Reason / reference"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
            </div>

            {createdCode && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                <div>
                  <p className="text-xs text-muted-foreground">New coupon code</p>
                  <p className="font-mono text-lg font-bold tracking-wider">{createdCode}</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => copyCode(createdCode)}>
                  {copied === createdCode ? <Check className="mr-1 h-4 w-4" /> : <Copy className="mr-1 h-4 w-4" />}
                  Copy code
                </Button>
              </div>
            )}

            <Button onClick={() => createMutation.mutate()} disabled={createMutation.isPending}>
              {createMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Generate coupon
            </Button>
          </CardContent>
        </Card>

        {/* Bulk event coupons */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Layers className="h-4 w-4 text-primary" /> Bulk create for an event
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="bulkEvent">Event name</Label>
                <Input
                  id="bulkEvent"
                  placeholder="Lagos Tech Expo 2027"
                  value={eventName}
                  onChange={(e) => setEventName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bulkQuantity">Quantity (1–500)</Label>
                <Input
                  id="bulkQuantity"
                  type="number"
                  min={1}
                  max={500}
                  value={quantity}
                  disabled={bulkCodes.trim().length > 0}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bulkAmountMode">Amount option</Label>
                <select
                  id="bulkAmountMode"
                  value={bulkAmountMode}
                  onChange={(e) =>
                    setBulkAmountMode(
                      e.target.value === "RANDOM" ? "RANDOM" : e.target.value === "CHOICE" ? "CHOICE" : "FIXED",
                    )
                  }
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="FIXED">Same amount for all</option>
                  <option value="RANDOM">Random amounts in a range</option>
                  <option value="CHOICE">Choose different amounts</option>
                </select>
              </div>
              {bulkAmountMode === "FIXED" && (
                <div className="space-y-1.5">
                  <Label htmlFor="bulkAmount">Amount each (₦)</Label>
                  <Input
                    id="bulkAmount"
                    inputMode="decimal"
                    placeholder="500"
                    value={bulkAmount}
                    onChange={(e) => setBulkAmount(e.target.value)}
                  />
                </div>
              )}
              {bulkAmountMode === "RANDOM" && (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="bulkMinAmount">Minimum amount (₦)</Label>
                    <Input
                      id="bulkMinAmount"
                      inputMode="decimal"
                      placeholder="100"
                      value={bulkMinAmount}
                      onChange={(e) => setBulkMinAmount(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="bulkMaxAmount">Maximum amount (₦)</Label>
                    <Input
                      id="bulkMaxAmount"
                      inputMode="decimal"
                      placeholder="2000"
                      value={bulkMaxAmount}
                      onChange={(e) => setBulkMaxAmount(e.target.value)}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground sm:col-span-2">
                    Each coupon gets a random whole-naira amount between the minimum and the maximum.
                  </p>
                </>
              )}
              {bulkAmountMode === "CHOICE" && (
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="bulkAmounts">Amounts to print (₦, comma separated)</Label>
                  <Input
                    id="bulkAmounts"
                    placeholder="100, 200, 500, 1000"
                    value={bulkAmounts}
                    onChange={(e) => setBulkAmounts(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Coupons print these amounts in this order and repeat them until the quantity is filled.
                  </p>
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="bulkKind">Coupon type</Label>
                <select
                  id="bulkKind"
                  value={bulkKind}
                  onChange={(e) => setBulkKind(e.target.value as "FREE" | "PURCHASED")}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="FREE">Free (given by admin)</option>
                  <option value="PURCHASED">Purchased</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bulkExpiry">Expiry date (optional)</Label>
                <Input
                  id="bulkExpiry"
                  type="date"
                  value={bulkExpiresAt}
                  onChange={(e) => setBulkExpiresAt(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bulkPrefix">Code prefix (optional)</Label>
                <Input
                  id="bulkPrefix"
                  placeholder="SRK or event initials, e.g. LTE"
                  value={bulkPrefix}
                  onChange={(e) => setBulkPrefix(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))}
                  maxLength={12}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="bulkCodes">Custom codes (optional)</Label>
                <textarea
                  id="bulkCodes"
                  rows={3}
                  placeholder="ILOVEYOU, WELCOME2027, LAGOS-ABCD-EFGH"
                  value={bulkCodes}
                  onChange={(e) => setBulkCodes(e.target.value)}
                  className="flex w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm uppercase shadow-sm transition-all placeholder:text-muted-foreground/70 focus-visible:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
                />
                <p className="text-xs text-muted-foreground">
                  Enter exact codes separated by commas or new lines. Each code must be 8 to 24 characters (letters, numbers, dash or underscore). When you add custom codes, the prefix is ignored and the quantity is the number of codes.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bulkNote">Note (optional)</Label>
                <Input
                  id="bulkNote"
                  placeholder="Reason / reference"
                  value={bulkNote}
                  onChange={(e) => setBulkNote(e.target.value)}
                />
              </div>
            </div>

            {bulkResult && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                <div>
                  <p className="text-xs text-muted-foreground">Created batch</p>
                  <p className="font-semibold">
                    {bulkResult.eventName} · {bulkResult.coupons.length} coupons
                  </p>
                  <p className="text-xs text-muted-foreground">
                    First codes: {bulkResult.coupons.slice(0, 3).map((c) => c.code).join(", ")}
                    {bulkResult.coupons.length > 3 ? " …" : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => downloadPdf(bulkResult.coupons, `${bulkResult.eventName}-${bulkResult.coupons.length}`)}
                    disabled={pdfBusy !== null}
                  >
                    {pdfBusy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <FileDown className="mr-1 h-4 w-4" />}
                    Download event PDF
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => voidBatchMutation.mutate(bulkResult.batchId)}
                    disabled={voidBatchMutation.isPending}
                  >
                    Void unused in batch
                  </Button>
                </div>
              </div>
            )}

            <Button onClick={() => bulkMutation.mutate()} disabled={bulkMutation.isPending}>
              {bulkMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Generate event coupons
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* PDF brand & guide setup */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">PDF brand & redeem guide</CardTitle>
          <Button variant="ghost" size="sm" onClick={() => setShowBranding((v) => !v)}>
            {showBranding ? <ChevronUp className="mr-1 h-4 w-4" /> : <ChevronDown className="mr-1 h-4 w-4" />}
            {showBranding ? "Hide setup" : "Show setup"}
          </Button>
        </CardHeader>
        {showBranding && (
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="pdfBrandMode">Coupon brand</Label>
                <select
                  id="pdfBrandMode"
                  value={pdfSettings.mode}
                  onChange={(e) =>
                    setPdfSettings((prev) => ({ ...prev, mode: e.target.value === "custom" ? "custom" : "saurinku" }))
                  }
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="saurinku">Saurinku Data (default)</option>
                  <option value="custom">User / partner brand</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pdfLayout">Print layout</Label>
                <select
                  id="pdfLayout"
                  value={pdfSettings.layout}
                  onChange={(e) =>
                    setPdfSettings((prev) => ({
                      ...prev,
                      layout:
                        e.target.value === "one"
                          ? "one"
                          : e.target.value === "twentyfour"
                            ? "twentyfour"
                            : e.target.value === "twelve"
                              ? "twelve"
                              : e.target.value === "fortyeight"
                                ? "fortyeight"
                                : "four",
                    }))
                  }
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="fortyeight">48 coupons per A4 page (almost square, amount on the right)</option>
                  <option value="twentyfour">24 coupons per A4 page (cut-outs)</option>
                  <option value="twelve">12 coupons per A4 page (cut-outs)</option>
                  <option value="four">4 coupons per A4 page (almost square, amount on the right)</option>
                  <option value="one">1 coupon per A4 page (voucher)</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pdfColor">Brand colour</Label>
                <div className="flex gap-2">
                  <input
                    id="pdfColor"
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(pdfSettings.color) ? pdfSettings.color : "#059669"}
                    onChange={(e) => setPdfSettings((prev) => ({ ...prev, color: e.target.value }))}
                    className="h-10 w-14 cursor-pointer rounded-md border border-input bg-background p-1"
                  />
                  <Input
                    value={pdfSettings.color}
                    onChange={(e) => setPdfSettings((prev) => ({ ...prev, color: e.target.value }))}
                    placeholder="#059669"
                  />
                </div>
              </div>

              {customMode && (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="pdfName">Brand name</Label>
                    <Input
                      id="pdfName"
                      placeholder="Your business name"
                      value={pdfSettings.name}
                      onChange={(e) => setPdfSettings((prev) => ({ ...prev, name: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pdfTagline">Tagline</Label>
                    <Input
                      id="pdfTagline"
                      placeholder="Short line about your brand"
                      value={pdfSettings.tagline}
                      onChange={(e) => setPdfSettings((prev) => ({ ...prev, tagline: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pdfWebsite">Website / handle</Label>
                    <Input
                      id="pdfWebsite"
                      placeholder="yourbrand.com or @yourbrand"
                      value={pdfSettings.website}
                      onChange={(e) => setPdfSettings((prev) => ({ ...prev, website: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pdfPhone">Support phone</Label>
                    <Input
                      id="pdfPhone"
                      placeholder="0801 234 5678"
                      value={pdfSettings.phone}
                      onChange={(e) => setPdfSettings((prev) => ({ ...prev, phone: e.target.value }))}
                    />
                  </div>
                </>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="pdfLogo">Brand logo (optional)</Label>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border border-input px-3 text-sm hover:bg-muted">
                    <Upload className="h-4 w-4" />
                    Upload logo
                    <input
                      id="pdfLogo"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void onLogoPick(e.target.files?.[0] ?? null)}
                    />
                  </label>
                  {pdfSettings.logoDataUrl && (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={pdfSettings.logoDataUrl}
                        alt="Brand logo preview"
                        className="h-10 w-10 rounded-md border border-border object-contain"
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setPdfSettings((prev) => ({ ...prev, logoDataUrl: null }))}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className={`grid gap-4 ${customMode ? "" : "lg:grid-cols-2"}`}>
              <div className="space-y-1.5">
                <Label htmlFor="pdfGuide">How to redeem (one step per line)</Label>
                <textarea
                  id="pdfGuide"
                  rows={5}
                  value={pdfSettings.guide}
                  onChange={(e) => setPdfSettings((prev) => ({ ...prev, guide: e.target.value }))}
                  className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
              </div>
              <div className="flex flex-col justify-between gap-3 rounded-lg border border-border/70 bg-muted/30 p-4 text-sm">
                <div>
                  <p className="font-medium">Brand preview</p>
                  <p className="text-xs text-muted-foreground">
                    {pdfSettings.mode === "custom"
                      ? `${pdfSettings.name || "Your brand"}${pdfSettings.tagline ? ` — ${pdfSettings.tagline}` : ""}. Small note: "Powered by Saurinku Data".`
                      : "Saurinku Data branding with website and redeem guide."}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setPdfSettings((prev) => ({
                        ...DEFAULT_PDF_SETTINGS,
                        layout: prev.layout,
                        guide: DEFAULT_COUPON_GUIDE.join("\n"),
                      }))
                    }
                  >
                    Reset brand
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPdfSettings((prev) => ({ ...prev, guide: DEFAULT_COUPON_GUIDE.join("\n") }))}
                  >
                    Reset guide steps
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Coupon report */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Coupon report</CardTitle>
          <p className="text-sm text-muted-foreground">
            {appliedFrom || appliedTo
              ? `Date range: ${appliedFrom || "the start"} to ${appliedTo || "today"} (UTC days).`
              : "All dates. Set a date range to filter the report."}{" "}
            Created figures use the creation date. Redeemed figures use the redemption date.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          {reportLoading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : reportError ? (
            <p className="text-sm text-destructive">{getApiError(reportError)}</p>
          ) : report ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-lg border border-border/70 p-3">
                  <p className="text-xs text-muted-foreground">Total coupons (created in range)</p>
                  <p className="text-xl font-bold">{report.totals.total}</p>
                  <p className="text-xs text-muted-foreground">{formatNaira(report.totals.totalValueKobo)} issued</p>
                </div>
                <div className="rounded-lg border border-border/70 p-3">
                  <p className="text-xs text-muted-foreground">Redeemed (redeemed in range)</p>
                  <p className="text-xl font-bold">{report.totals.redeemed}</p>
                  <p className="text-xs text-muted-foreground">{formatNaira(report.totals.redeemedValueKobo)} credited</p>
                </div>
                <div className="rounded-lg border border-border/70 p-3">
                  <p className="text-xs text-muted-foreground">Still active (created in range)</p>
                  <p className="text-xl font-bold">{report.totals.active}</p>
                  <p className="text-xs text-muted-foreground">{formatNaira(report.totals.activeValueKobo)} unused</p>
                </div>
                <div className="rounded-lg border border-border/70 p-3">
                  <p className="text-xs text-muted-foreground">Void or expired (created in range)</p>
                  <p className="text-xl font-bold">{report.totals.void + report.totals.expired}</p>
                  <p className="text-xs text-muted-foreground">
                    {report.totals.void} void · {report.totals.expired} expired
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-4 text-sm">
                <span>
                  Free: <strong>{report.totals.free}</strong> ({formatNaira(report.totals.freeValueKobo)})
                </span>
                <span>
                  Purchased: <strong>{report.totals.purchased}</strong> ({formatNaira(report.totals.purchasedValueKobo)})
                </span>
              </div>
              {report.daily.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-border/70">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead>Date</TableHead>
                        <TableHead>Created (by creation date)</TableHead>
                        <TableHead>Created value</TableHead>
                        <TableHead>Redeemed (by redemption date)</TableHead>
                        <TableHead>Redeemed value</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {report.daily.map((d) => (
                        <TableRow key={d.date}>
                          <TableCell className="text-sm">{d.date}</TableCell>
                          <TableCell className="text-sm">{d.created}</TableCell>
                          <TableCell className="text-sm">{formatNaira(d.createdValueKobo)}</TableCell>
                          <TableCell className="text-sm">{d.redeemed}</TableCell>
                          <TableCell className="text-sm">{formatNaira(d.redeemedValueKobo)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <CardTitle className="text-base">Coupons</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={toggleAll}
              disabled={coupons.length === 0}
            >
              {allSelected ? "Clear selection" : "Select all"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => void downloadCsv()} disabled={csvBusy}>
              {csvBusy ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <FileDown className="mr-1 h-3.5 w-3.5" />}
              Download CSV
            </Button>
            <Button
              size="sm"
              onClick={() => downloadPdf(selectedCoupons, `${selectedCoupons.length}-selected`)}
              disabled={selectedCoupons.length === 0 || pdfBusy !== null}
            >
              {pdfBusy === `${selectedCoupons.length}-selected` ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-1 h-4 w-4" />
              )}
              Download selected PDF ({selectedCoupons.length})
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="flex flex-wrap items-end gap-3 border-b p-4">
            <div className="space-y-1">
              <Label htmlFor="couponFrom">From date</Label>
              <Input
                id="couponFrom"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-9"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="couponTo">To date</Label>
              <Input
                id="couponTo"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-9"
              />
            </div>
            <Button
              size="sm"
              onClick={() => {
                setAppliedFrom(fromDate);
                setAppliedTo(toDate);
              }}
            >
              Apply date filter
            </Button>
            {(appliedFrom || appliedTo || fromDate || toDate) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setFromDate("");
                  setToDate("");
                  setAppliedFrom("");
                  setAppliedTo("");
                }}
              >
                Clear filter
              </Button>
            )}
          </div>
          {isLoading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : error ? (
            <p className="p-4 text-sm text-destructive">{getApiError(error)}</p>
          ) : coupons.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">No coupons yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-10">
                      <input
                        type="checkbox"
                        aria-label="Select all coupons"
                        checked={allSelected}
                        onChange={toggleAll}
                        className="h-4 w-4 accent-emerald-600"
                      />
                    </TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>For</TableHead>
                    <TableHead>Generated by</TableHead>
                    <TableHead>Redeemed</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {coupons.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>
                        <input
                          type="checkbox"
                          aria-label={`Select coupon ${c.code}`}
                          checked={selectedIds.has(c.id)}
                          onChange={() => toggleOne(c.id)}
                          className="h-4 w-4 accent-emerald-600"
                        />
                      </TableCell>
                      <TableCell className="font-mono font-semibold">
                        <button
                          type="button"
                          onClick={() => copyCode(c.code)}
                          className="inline-flex items-center gap-1.5 hover:text-primary"
                          title="Copy code"
                        >
                          {c.code}
                          {copied === c.code ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5 opacity-50" />}
                        </button>
                        {c.eventName && (
                          <p className="mt-0.5 font-sans text-[11px] font-normal text-muted-foreground">{c.eventName}</p>
                        )}
                      </TableCell>
                      <TableCell className="font-semibold">{formatNaira(c.amountKobo)}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            c.status === "ACTIVE" ? "success" : c.status === "REDEEMED" ? "info" : "secondary"
                          }
                        >
                          {c.status}
                        </Badge>
                        <p className="mt-1 text-[11px] text-muted-foreground">{c.kind === "PURCHASED" ? "Purchased" : "Free"}</p>
                      </TableCell>
                      <TableCell className="text-sm">
                        {c.assignedUserEmail ? (
                          <>
                            <p>{c.assignedUserEmail}</p>
                            {c.assignedUserName && <p className="text-xs text-muted-foreground">{c.assignedUserName}</p>}
                          </>
                        ) : (
                          <span className="text-muted-foreground">Any user</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">
                        <p>{c.createdByEmail}</p>
                        <p className="text-xs text-muted-foreground">
                          {c.createdByRole ?? "ADMIN"} · {formatDate(c.createdAt)}
                        </p>
                      </TableCell>
                      <TableCell className="text-sm">
                        {c.redeemedAt ? (
                          <>
                            <p>{c.redeemedByEmail ?? "—"}</p>
                            <p className="text-xs text-muted-foreground">{formatDate(c.redeemedAt)}</p>
                          </>
                        ) : (
                          <span className="text-muted-foreground">Not used</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => downloadPdf([c], c.code)}
                            disabled={pdfBusy !== null}
                            title="Download this coupon as PDF"
                          >
                            {pdfBusy === c.code ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Download className="h-3.5 w-3.5" />
                            )}
                            PDF
                          </Button>
                          {c.status === "ACTIVE" && (
                            <>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => expireMutation.mutate(c.id)}
                                disabled={expireMutation.isPending}
                              >
                                Expire now
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => voidMutation.mutate(c.id)}
                                disabled={voidMutation.isPending}
                              >
                                Void
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
