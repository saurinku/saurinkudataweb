"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Wallet as WalletIcon,
  ArrowDownLeft,
  ArrowUpRight,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Layers,
  Plus,
  Eye,
  EyeOff,
  Inbox,
  Check,
  Copy,
  CreditCard,
  Ticket,
  Clock,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { api, getApiError } from "@/lib/api";
import { toast } from "@/components/ui/use-toast";
import { formatNaira, formatDate } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const LEDGER_TYPE_LABELS: Record<string, string> = {
  WALLET_FUNDING: "Wallet funding",
  AIRTIME_PURCHASE: "Airtime",
  DATA_PURCHASE: "Data",
  CABLE_PAYMENT: "Cable TV",
  ELECTRICITY_PAYMENT: "Electricity",
  EDUCATION_PURCHASE: "Education",
  INSURANCE_PURCHASE: "Insurance",
  REFUND: "Refund",
  REVERSAL: "Reversal",
  COMMISSION: "Commission",
  BONUS: "Bonus",
  ADJUSTMENT: "Adjustment",
};

interface FundingAccount {
  provider: string;
  simulated: boolean;
  bankTransfer: boolean;
  account: {
    accountNumber: string;
    bankName: string;
    accountName: string;
    reference: string;
    provider: string;
    createdAt: string;
  } | null;
  accounts?: Array<{
    accountNumber: string;
    bankName: string;
    accountName: string;
    reference: string;
    provider: string;
    createdAt: string;
  }>;
  kyc: {
    tier: number;
    identityVerified: boolean;
    required: boolean;
    missing: string[];
  };
  limits: {
    maxBalanceKobo: number | null;
    dailyOutflowKobo: number;
    identityRequirement: string;
  };
  identityCheck: {
    available: boolean;
    simulated: boolean;
  };
  instructions: string[];
  methods?: {
    bankTransfer: boolean;
    dynamicAccount: boolean;
    coupon: boolean;
    online: boolean;
  };
  fee: {
    enabled: boolean;
    amountKobo: number;
  };
  feeNote: string;
}

interface DynamicAccountResult {
  reference: string;
  amount: number;
  feeKobo: number;
  creditedAmount: number;
  accountNumber: string;
  accountName: string;
  bankName: string;
  bankCode: string | null;
  ussdPayment: string | null;
  expiresOn: string | null;
  expiresInSeconds: number | null;
  transactionReference: string;
}

const AUTO_CHECK_INTERVAL_MS = 15_000;
const AUTO_CHECK_MAX_MS = 5 * 60 * 1000;

interface FundingRequeryResult {
  status: "credited" | "already-completed" | "still-pending" | "failed" | "no-transaction" | "not-monnify";
  reference: string;
  providerStatus: string | null;
  amountPaidKobo?: number;
  message: string;
  at: string;
}

type FundingMethodId = "bank" | "dynamic" | "coupon" | "online";

export default function WalletPage() {
  const [page, setPage] = useState(1);
  const [balanceVisible, setBalanceVisible] = useState(true);
  const [amountNaira, setAmountNaira] = useState("");
  const [dynamicAmount, setDynamicAmount] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [methodOpen, setMethodOpen] = useState(true);
  const [selectedMethod, setSelectedMethod] = useState<FundingMethodId | null>(null);
  const [dynamicResult, setDynamicResult] = useState<DynamicAccountResult | null>(null);
  const [bankCheckMessage, setBankCheckMessage] = useState<string | null>(null);
  const [dynamicCheck, setDynamicCheck] = useState<FundingRequeryResult | null>(null);
  const [autoChecking, setAutoChecking] = useState(false);
  const [autoCheckStartedAt, setAutoCheckStartedAt] = useState<number | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const limit = 20;

  const { data: walletData, isLoading: walletLoading, error: walletError } = useQuery({
    queryKey: ["wallet"],
    queryFn: async () => {
      const { data } = await api.get("/wallet");
      return data.data;
    },
    refetchInterval: 15000,
  });

  const fundingQuery = useQuery({
    queryKey: ["funding", "account"],
    queryFn: async () => {
      const { data } = await api.get("/wallet/funding/account");
      return data.data as FundingAccount;
    },
    retry: false,
    refetchInterval: 30000,
  });

  const onlineMutation = useMutation({
    mutationFn: async () => {
      const amountKobo = Math.round(parseFloat(amountNaira || "0") * 100);
      const { data } = await api.post("/wallet/funding/initialize", { amount: amountKobo });
      const init = data.data;
      if (init.simulated) {
        await api.post("/wallet/funding/simulate-pay", { reference: init.reference });
        return { ...init, settled: true };
      }
      if (init.paymentUrl) {
        window.open(init.paymentUrl, "_blank", "noopener,noreferrer");
      }
      return { ...init, settled: false };
    },
    onSuccess: (res) => {
      if (res.settled) {
        const credited = res.creditedAmount ?? res.amount;
        toast({ title: "Wallet funded", description: `${formatNaira(credited)} added to your wallet.` });
      } else {
        toast({ title: "Payment started", description: "Complete the payment in the new window. Your balance updates automatically." });
      }
      queryClient.invalidateQueries({ queryKey: ["wallet"] });
      queryClient.invalidateQueries({ queryKey: ["funding"] });
    },
    onError: (err) =>
      toast({ title: "Could not fund wallet", description: getApiError(err), variant: "destructive" }),
  });

  const dynamicMutation = useMutation({
    mutationFn: async () => {
      const amountKobo = Math.round(parseFloat(dynamicAmount || "0") * 100);
      const { data } = await api.post("/wallet/funding/dynamic-account", { amount: amountKobo });
      return data.data as DynamicAccountResult;
    },
    onSuccess: (res) => {
      setDynamicResult(res);
      setDynamicCheck(null);
      setAutoChecking(false);
      setAutoCheckStartedAt(null);
      queryClient.invalidateQueries({ queryKey: ["wallet"] });
      queryClient.invalidateQueries({ queryKey: ["funding"] });
      queryClient.invalidateQueries({ queryKey: ["wallet", "ledger"] });
    },
    onError: (err) =>
      toast({ title: "Could not create account", description: getApiError(err), variant: "destructive" }),
  });

  const checkBankMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post("/wallet/funding/account/requery");
      return data as {
        message?: string;
        data?: {
          credited: number;
          alreadyCredited: number;
          stillPending: number;
          held: number;
          errors: string[];
        };
      };
    },
    onSuccess: (res) => {
      const message = res.message ?? "Check complete.";
      setBankCheckMessage(message);
      queryClient.invalidateQueries({ queryKey: ["wallet"] });
      queryClient.invalidateQueries({ queryKey: ["funding"] });
      queryClient.invalidateQueries({ queryKey: ["wallet", "ledger"] });
      if ((res.data?.credited ?? 0) > 0) {
        toast({ title: "Wallet funded", description: message });
      }
    },
    onError: (err) => {
      setBankCheckMessage(getApiError(err));
      toast({ title: "Could not check payment", description: getApiError(err), variant: "destructive" });
    },
  });

  const checkDynamicMutation = useMutation({
    mutationFn: async (reference: string) => {
      const { data } = await api.post(
        `/wallet/funding/payments/${encodeURIComponent(reference)}/requery`,
      );
      return data as { message?: string; data: FundingRequeryResult };
    },
    onSuccess: (res) => {
      const result = res.data;
      setDynamicCheck(result);
      queryClient.invalidateQueries({ queryKey: ["wallet"] });
      queryClient.invalidateQueries({ queryKey: ["funding"] });
      queryClient.invalidateQueries({ queryKey: ["wallet", "ledger"] });
      if (result.status === "credited") {
        setAutoChecking(false);
        toast({ title: "Wallet funded", description: res.message ?? result.message });
      } else if (result.status === "failed") {
        setAutoChecking(false);
        toast({ title: "Payment not credited", description: result.message, variant: "destructive" });
      }
    },
    onError: (err) => {
      setAutoChecking(false);
      toast({ title: "Could not check payment", description: getApiError(err), variant: "destructive" });
    },
  });
  const { mutate: checkDynamic } = checkDynamicMutation;

  useEffect(() => {
    if (!autoChecking || !dynamicResult) return;
    const status = dynamicCheck?.status;
    if (status === "credited" || status === "already-completed" || status === "failed") return;
    const startedAt = autoCheckStartedAt ?? Date.now();
    let deadline = startedAt + AUTO_CHECK_MAX_MS;
    const expiresAt = dynamicResult.expiresOn ? new Date(dynamicResult.expiresOn).getTime() : NaN;
    if (Number.isFinite(expiresAt) && expiresAt < deadline) deadline = expiresAt;
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      setAutoChecking(false);
      return;
    }
    const timer = setTimeout(() => {
      if (Date.now() >= deadline) {
        setAutoChecking(false);
        return;
      }
      checkDynamic(dynamicResult.reference);
    }, Math.min(AUTO_CHECK_INTERVAL_MS, remaining));
    return () => clearTimeout(timer);
  }, [autoChecking, dynamicResult, dynamicCheck, autoCheckStartedAt, checkDynamic]);

  const couponMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post("/wallet/funding/coupon/redeem", {
        code: couponCode.trim().toUpperCase(),
      });
      return data as { message?: string; data?: { amountKobo?: number } };
    },
    onSuccess: (res) => {
      toast({
        title: "Coupon applied",
        description: res.message ?? "Your wallet has been credited.",
      });
      setCouponCode("");
      queryClient.invalidateQueries({ queryKey: ["wallet"] });
      queryClient.invalidateQueries({ queryKey: ["funding"] });
      queryClient.invalidateQueries({ queryKey: ["wallet", "ledger"] });
    },
    onError: (err) =>
      toast({ title: "Coupon not applied", description: getApiError(err), variant: "destructive" }),
  });

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      toast({ title: "Copied" });
      setTimeout(() => setCopied(null), 2000);
    } catch {
      toast({ title: "Could not copy", variant: "destructive" });
    }
  };

  const { data: ledgerData, isLoading: ledgerLoading, error: ledgerError } = useQuery({
    queryKey: ["wallet", "ledger", page],
    queryFn: async () => {
      const { data } = await api.get(`/wallet/ledger?page=${page}&limit=${limit}`);
      return data;
    },
  });

  useEffect(() => {
    if (walletError) toast({ title: "Couldn't load wallet", description: getApiError(walletError), variant: "destructive" });
  }, [walletError]);
  useEffect(() => {
    if (ledgerError) toast({ title: "Couldn't load ledger", description: getApiError(ledgerError), variant: "destructive" });
  }, [ledgerError]);

  const entries = ledgerData?.data ?? [];
  const meta = ledgerData?.meta;

  const funding = fundingQuery.data;
  const methods = funding?.methods ?? {
    bankTransfer: !!funding?.bankTransfer,
    dynamicAccount: false,
    coupon: false,
    online: !funding?.bankTransfer,
  };
  const feeEnabled = !!funding?.fee?.enabled && (funding?.fee?.amountKobo ?? 0) > 0;
  const feeChargeLabel = feeEnabled ? ` (${formatNaira(funding!.fee.amountKobo)} charge)` : "";

  const options: Array<{ id: FundingMethodId; label: string; icon: typeof CreditCard }> = [];
  if (methods.bankTransfer) {
    options.push({ id: "bank", label: `Automated Bank Transfer${feeChargeLabel}`, icon: CreditCard });
  }
  if (methods.dynamicAccount) {
    options.push({ id: "dynamic", label: `Instant Transfer Account (no KYC)${feeChargeLabel}`, icon: CreditCard });
  }
  if (methods.coupon) {
    options.push({ id: "coupon", label: "Fund with coupon", icon: Ticket });
  }
  if (methods.online) {
    options.push({
      id: "online",
      label: funding?.simulated ? "Simulated payment" : "Pay with card (Paystack)",
      icon: CreditCard,
    });
  }
  const activeMethod: FundingMethodId | null =
    selectedMethod && options.some((o) => o.id === selectedMethod)
      ? selectedMethod
      : options[0]?.id ?? null;

  const bankAccounts = funding?.accounts?.length
    ? funding.accounts
    : funding?.account
      ? [funding.account]
      : [];

  const dynamicGrossKobo = Math.round(parseFloat(dynamicAmount || "0") * 100);
  const dynamicFeeKobo = feeEnabled
    ? Math.min(dynamicGrossKobo, funding!.fee.amountKobo)
    : 0;
  const dynamicNetKobo = Math.max(0, dynamicGrossKobo - dynamicFeeKobo);

  const onlineGrossKobo = Math.round(parseFloat(amountNaira || "0") * 100);
  const onlineFeeKobo = feeEnabled ? Math.min(onlineGrossKobo, funding!.fee.amountKobo) : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* Header */}
      <div className="flex items-center gap-4">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
          <WalletIcon className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Wallet</h1>
          <p className="text-sm text-muted-foreground">Manage your balance and ledger</p>
        </div>
      </div>

      {/* Balance cards */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="noise relative overflow-hidden rounded-3xl bg-brand-gradient p-7 text-white shadow-xl shadow-emerald-600/20">
          <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-white/10 blur-3xl" />
          <div className="relative flex items-start justify-between">
            <div>
              <p className="flex items-center gap-2 text-sm font-medium text-emerald-50/85">
                <WalletIcon className="h-4 w-4" />
                Available Balance
              </p>
              {walletLoading ? (
                <Loader2 className="mt-3 h-8 w-8 animate-spin text-emerald-100" />
              ) : (
                <p className="mt-2 text-3xl font-extrabold tracking-tight">
                  {balanceVisible ? formatNaira(walletData?.available ?? 0) : "₦ ••••••"}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setBalanceVisible((v) => !v)}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/20"
              title={balanceVisible ? "Hide balance" : "Show balance"}
              aria-label={balanceVisible ? "Hide balance" : "Show balance"}
            >
              {balanceVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <Card className="border-border/70">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Layers className="h-4 w-4" />
              Ledger Balance
            </CardTitle>
          </CardHeader>
          <CardContent>
            {walletLoading ? (
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            ) : (
              <p className="text-3xl font-extrabold tracking-tight">
                {balanceVisible ? formatNaira(walletData?.ledger ?? 0) : "₦ ••••••"}
              </p>
            )}
            <p className="mt-1.5 text-xs text-muted-foreground">
              Includes pending & unconfirmed transactions
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Fund Wallet dropdown */}
      <Card className="border-border/70">
        <button
          type="button"
          onClick={() => setMethodOpen((v) => !v)}
          className="flex w-full items-center justify-between rounded-2xl bg-muted/40 px-5 py-4 text-left transition-colors hover:bg-muted/60"
          aria-expanded={methodOpen}
        >
          <span className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <CreditCard className="h-5 w-5" />
            </span>
            <span className="text-lg font-semibold">Fund Wallet</span>
          </span>
          {methodOpen ? <ChevronUp className="h-5 w-5 text-muted-foreground" /> : <ChevronDown className="h-5 w-5 text-muted-foreground" />}
        </button>

        {methodOpen && (
          <CardContent className="space-y-5 pt-5">
            {fundingQuery.isLoading ? (
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            ) : fundingQuery.error ? (
              <p className="text-sm text-muted-foreground">{getApiError(fundingQuery.error)}</p>
            ) : options.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No funding method is available right now. Please contact support.
              </p>
            ) : (
              <>
                <div className="space-y-2">
                  {options.map((opt) => {
                    const Icon = opt.icon;
                    const active = activeMethod === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSelectedMethod(opt.id)}
                        className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors ${
                          active
                            ? "border-primary/50 bg-primary/10 text-foreground"
                            : "border-border/70 hover:bg-muted/40"
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <Icon className="h-4 w-4 text-primary" />
                          {opt.label}
                        </span>
                        {active ? <Check className="h-4 w-4 text-primary" /> : null}
                      </button>
                    );
                  })}
                </div>

                {/* Automated bank transfer (reserved account) */}
                {activeMethod === "bank" && (
                  <div className="space-y-4 rounded-2xl border border-border/70 p-4">
                    {bankAccounts.length > 0 ? (
                      <>
                        <div className="grid gap-4 sm:grid-cols-2">
                          {bankAccounts.map((acct) => (
                            <div key={acct.accountNumber} className="space-y-3 rounded-2xl border border-border bg-muted/30 p-4">
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <p className="text-xs text-muted-foreground">Bank</p>
                                  <p className="font-semibold">{acct.bankName}</p>
                                </div>
                                <Badge variant="outline">
                                  {funding?.provider === "monnify" ? "Monnify" : (funding?.provider ?? "")}
                                </Badge>
                              </div>
                              <div>
                                <p className="text-xs text-muted-foreground">Account number</p>
                                <div className="flex items-center gap-2">
                                  <p className="text-2xl font-bold tracking-wider">{acct.accountNumber}</p>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => copyText(acct.accountNumber, acct.accountNumber)}
                                    title="Copy account number"
                                  >
                                    {copied === acct.accountNumber ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                                  </Button>
                                </div>
                              </div>
                              <div>
                                <p className="text-xs text-muted-foreground">Account name</p>
                                <p className="font-medium">{acct.accountName}</p>
                              </div>
                              {feeEnabled && (
                                <div className="flex items-center justify-between rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs">
                                  <span className="font-medium text-amber-700 dark:text-amber-400">
                                    Platform fee (deducted from funding)
                                  </span>
                                  <span className="font-bold text-amber-700 dark:text-amber-400">
                                    {formatNaira(funding!.fee.amountKobo)}
                                  </span>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                        <div className="space-y-2 text-sm text-muted-foreground">
                          {funding?.instructions.map((line, i) => (
                            <p key={i}>• {line}</p>
                          ))}
                        </div>
                        <p className="text-xs text-muted-foreground">{funding?.feeNote}</p>
                        {bankCheckMessage ? (
                          <p className="text-sm text-muted-foreground">{bankCheckMessage}</p>
                        ) : null}
                        <Button
                          variant="outline"
                          disabled={checkBankMutation.isPending}
                          onClick={() => {
                            setBankCheckMessage(null);
                            checkBankMutation.mutate();
                          }}
                        >
                          {checkBankMutation.isPending ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          ) : null}
                          {checkBankMutation.isPending ? "Checking payment..." : "I have sent the money"}
                        </Button>
                      </>
                    ) : (
                      <div className="space-y-2">
                        <p className="text-sm text-muted-foreground">
                          You do not have a reserved account yet. Verify your identity through KYC to generate your static account.
                        </p>
                        <Link href="/kyc" className="text-sm font-medium text-primary underline">
                          Go to KYC tab
                        </Link>
                      </div>
                    )}
                  </div>
                )}

                {/* Dynamic account (Monnify, no KYC) */}
                {activeMethod === "dynamic" && (
                  <div className="space-y-4 rounded-2xl border border-border/70 p-4">
                    <div>
                      <p className="text-sm font-medium">One-time account number</p>
                      <p className="text-xs text-muted-foreground">
                        No KYC needed. Generate an account number, then transfer the exact amount. The account expires after about 40 minutes.
                      </p>
                    </div>

                    {dynamicResult ? (
                      <div className="space-y-3 rounded-2xl border border-border bg-muted/30 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-xs text-muted-foreground">Bank</p>
                            <p className="font-semibold">{dynamicResult.bankName}</p>
                          </div>
                          <Badge variant="outline">Monnify</Badge>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Account number</p>
                          <div className="flex items-center gap-2">
                            <p className="text-2xl font-bold tracking-wider">{dynamicResult.accountNumber}</p>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => copyText(dynamicResult.accountNumber, "dynamic-account")}
                              title="Copy account number"
                            >
                              {copied === "dynamic-account" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                            </Button>
                          </div>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Account name</p>
                          <p className="font-medium">{dynamicResult.accountName}</p>
                        </div>
                        <div className="grid gap-2 text-sm sm:grid-cols-2">
                          <div className="rounded-xl bg-background/60 p-3">
                            <p className="text-xs text-muted-foreground">Send exactly</p>
                            <p className="font-bold">{formatNaira(dynamicResult.amount)}</p>
                          </div>
                          <div className="rounded-xl bg-background/60 p-3">
                            <p className="text-xs text-muted-foreground">Wallet gets</p>
                            <p className="font-bold text-emerald-600 dark:text-emerald-400">
                              {formatNaira(dynamicResult.creditedAmount)}
                            </p>
                          </div>
                        </div>
                        {dynamicResult.feeKobo > 0 && (
                          <div className="flex items-center justify-between rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs">
                            <span className="font-medium text-amber-700 dark:text-amber-400">Platform fee</span>
                            <span className="font-bold text-amber-700 dark:text-amber-400">
                              {formatNaira(dynamicResult.feeKobo)}
                            </span>
                          </div>
                        )}
                        {dynamicResult.expiresOn && (
                          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Clock className="h-3.5 w-3.5" />
                            Expires at {new Date(dynamicResult.expiresOn).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground">
                          Transfer the exact amount from your bank app. Your wallet is credited automatically when the transfer arrives.
                        </p>
                        {dynamicCheck ? (
                          <p
                            className={`text-xs ${
                              dynamicCheck.status === "credited"
                                ? "font-medium text-emerald-600 dark:text-emerald-400"
                                : dynamicCheck.status === "failed"
                                  ? "font-medium text-rose-600 dark:text-rose-400"
                                  : "text-muted-foreground"
                            }`}
                          >
                            {dynamicCheck.message}
                          </p>
                        ) : null}
                        <div className="flex flex-wrap gap-2">
                          <Button
                            variant="outline"
                            disabled={checkDynamicMutation.isPending}
                            onClick={() => {
                              if (!dynamicResult) return;
                              setAutoChecking(true);
                              setAutoCheckStartedAt(Date.now());
                              checkDynamic(dynamicResult.reference);
                              queryClient.invalidateQueries({ queryKey: ["wallet"] });
                              queryClient.invalidateQueries({ queryKey: ["funding"] });
                              queryClient.invalidateQueries({ queryKey: ["wallet", "ledger"] });
                            }}
                          >
                            {checkDynamicMutation.isPending ? (
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            ) : null}
                            {checkDynamicMutation.isPending ? "Checking payment..." : "I have sent the money"}
                          </Button>
                          <Button
                            variant="ghost"
                            onClick={() => {
                              setDynamicResult(null);
                              setDynamicCheck(null);
                              setAutoChecking(false);
                              setAutoCheckStartedAt(null);
                              setDynamicAmount("");
                            }}
                          >
                            Generate another
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div>
                          <label className="text-xs text-muted-foreground">Amount to send (₦)</label>
                          <Input
                            value={dynamicAmount}
                            onChange={(e) => setDynamicAmount(e.target.value)}
                            placeholder="1000"
                            inputMode="decimal"
                          />
                        </div>
                        {dynamicGrossKobo > 0 && (
                          <p className="text-xs text-muted-foreground">
                            You send {formatNaira(dynamicGrossKobo)}
                            {feeEnabled ? ` · Fee ${formatNaira(dynamicFeeKobo)}` : ""} · Wallet gets{" "}
                            <span className="font-semibold text-foreground">{formatNaira(dynamicNetKobo)}</span>
                          </p>
                        )}
                        <Button
                          onClick={() => dynamicMutation.mutate()}
                          disabled={dynamicMutation.isPending || dynamicGrossKobo < 100_00 || (feeEnabled && dynamicNetKobo <= 0)}
                        >
                          {dynamicMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                          Generate account number
                        </Button>
                        <p className="text-xs text-muted-foreground">{funding?.feeNote}</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Coupon */}
                {activeMethod === "coupon" && (
                  <div className="space-y-4 rounded-2xl border border-border/70 p-4">
                    <div>
                      <p className="text-sm font-medium">Apply a coupon code</p>
                      <p className="text-xs text-muted-foreground">
                        Enter a coupon code created for you by an admin. Only active coupons work, and your wallet is credited at once.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-end gap-3">
                      <div className="min-w-[200px] flex-1">
                        <label className="text-xs text-muted-foreground">Coupon code</label>
                        <Input
                          value={couponCode}
                          onChange={(e) => {
                            // Keep letters, numbers, dash and underscore so custom codes work.
                            const cleaned = e.target.value
                              .toUpperCase()
                              .replace(/[^A-Z0-9_-]/g, "");
                            const compact = cleaned.replace(/[-_]/g, "");
                            const isDefaultPrefix =
                              compact.startsWith("SRK") && compact.length <= 11;
                            // Preserve any code that already uses its own separators (custom codes).
                            if (cleaned !== compact && !isDefaultPrefix) {
                              setCouponCode(cleaned.slice(0, 24));
                              return;
                            }
                            // Auto-format the default SRK-XXXX-XXXX pattern with dashes.
                            let formatted = compact;
                            if (isDefaultPrefix) {
                              formatted = compact.slice(0, 3);
                              if (compact.length > 3) formatted += `-${compact.slice(3, 7)}`;
                              if (compact.length > 7) formatted += `-${compact.slice(7, 11)}`;
                            }
                            setCouponCode(formatted.slice(0, 24));
                          }}
                          placeholder="SRK-XXXX-XXXX"
                        />
                      </div>
                      <Button
                        onClick={() => couponMutation.mutate()}
                        disabled={couponMutation.isPending || couponCode.trim().length < 4}
                      >
                        {couponMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                        Apply coupon
                      </Button>
                    </div>
                  </div>
                )}

                {/* Paystack / simulated online */}
                {activeMethod === "online" && (
                  <div className="space-y-3 rounded-2xl border border-border/70 p-4">
                    <div className="flex flex-wrap items-end gap-3">
                      <div className="min-w-[180px] flex-1">
                        <label className="text-xs text-muted-foreground">Amount (₦)</label>
                        <Input
                          value={amountNaira}
                          onChange={(e) => setAmountNaira(e.target.value)}
                          placeholder="1000"
                          inputMode="decimal"
                        />
                      </div>
                      <Button
                        onClick={() => onlineMutation.mutate()}
                        disabled={onlineMutation.isPending || !(parseFloat(amountNaira || "0") >= 100) || (feeEnabled && onlineFeeKobo >= onlineGrossKobo)}
                      >
                        {onlineMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                        {funding?.simulated ? "Simulate payment" : "Pay with Paystack"}
                      </Button>
                    </div>
                    {onlineGrossKobo > 0 && feeEnabled && (
                      <p className="text-xs text-muted-foreground">
                        You pay {formatNaira(onlineGrossKobo)} · Fee {formatNaira(onlineFeeKobo)} · Wallet gets{" "}
                        <span className="font-semibold text-foreground">
                          {formatNaira(Math.max(0, onlineGrossKobo - onlineFeeKobo))}
                        </span>
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      Minimum ₦100. {funding?.feeNote}
                    </p>
                  </div>
                )}
              </>
            )}
          </CardContent>
        )}
      </Card>

      {/* Ledger */}
      <Card className="border-border/70">
        <CardHeader>
          <CardTitle className="text-lg">Transaction Ledger</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {ledgerLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : entries.length === 0 ? (
            <div className="flex flex-col items-center py-12 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
                <Inbox className="h-5 w-5 text-muted-foreground" />
              </span>
              <p className="mt-4 font-medium">No ledger entries yet</p>
              <p className="mt-1 text-sm text-muted-foreground">Fund your wallet to get started.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Description</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Balance After</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((entry: Record<string, unknown>) => (
                  <TableRow key={entry.id as string}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                            entry.direction === "CREDIT"
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                              : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {entry.direction === "CREDIT" ? (
                            <ArrowDownLeft className="h-3.5 w-3.5" />
                          ) : (
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          )}
                        </span>
                        <span className="font-medium">{entry.description as string}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {LEDGER_TYPE_LABELS[entry.type as string] ?? (entry.type as string)}
                    </TableCell>
                    <TableCell
                      className={`font-semibold ${
                        entry.direction === "CREDIT"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {entry.direction === "CREDIT" ? "+" : "−"}
                      {formatNaira(entry.amount as number)}
                    </TableCell>
                    <TableCell>{formatNaira(entry.balanceAfter as number)}</TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(entry.createdAt as string)}</TableCell>
                  </TableRow>
                ))}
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
