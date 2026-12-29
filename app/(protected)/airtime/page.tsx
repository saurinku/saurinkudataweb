"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Smartphone, Loader2, CheckCircle2 } from "lucide-react";
import { api, getApiError } from "@/lib/api";
import { detectNigerianNetwork, formatNaira, generateIdempotencyKey, normalizePhoneNumber, sanitizeNumericInput } from "@/lib/utils";
import { airtimeProviderCost, pricedTotal, useAirtimeDiscounts, useServiceRule, useServiceVisible } from "@/lib/pricing";
import { ServiceUnavailable } from "@/components/service-unavailable";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PinRequiredNotice } from "@/components/purchase/pin-required-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PinInput } from "@/components/ui/pin-input";
import { Label } from "@/components/ui/label";
import { NetworkLogo, networkBrand } from "@/components/network-logo";
import { toast } from "@/components/ui/use-toast";

const QUICK_AMOUNTS = [100, 200, 500, 1000] as const;

const airtimeSchema = z.object({
  networkCode: z.string().min(1, "Please select a network"),
  phoneNumber: z
    .string()
    .transform(normalizePhoneNumber)
    .refine((value) => /^\+?[1-9]\d{6,14}$/.test(value), "Enter a valid phone number"),
  amount: z
    .number({ invalid_type_error: "Enter a valid amount" })
    .int()
    .positive("Amount must be positive"),
  pin: z.string().regex(/^\d{4}$/, "Enter your 4-digit transaction PIN"),
});

type AirtimeForm = z.infer<typeof airtimeSchema>;

export default function AirtimePage() {
  const visible = useServiceVisible("AIRTIME");
  if (!visible) return <ServiceUnavailable name="Airtime" />;
  return <AirtimePageInner />;
}

function AirtimePageInner() {
  const router = useRouter();
  const [success, setSuccess] = useState(false);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [amountText, setAmountText] = useState("");
  const pricingRule = useServiceRule("AIRTIME");
  const airtimeDiscounts = useAirtimeDiscounts();

  const { data: networks, isLoading: networksLoading } = useQuery({
    queryKey: ["airtime", "networks"],
    queryFn: async () => {
      const { data } = await api.get("/airtime/networks");
      return data.data;
    },
  });

  const { data: wallet } = useQuery({
    queryKey: ["wallet"],
    queryFn: async () => {
      const { data } = await api.get("/wallet");
      return data.data as { available: number };
    },
  });

  const {
    register,
    control,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<AirtimeForm>({
    resolver: zodResolver(airtimeSchema),
    defaultValues: { amount: 0 },
  });

  const phoneValue = watch("phoneNumber");

  // Set the network from the phone prefix so the user does not pick a wrong one.
  useEffect(() => {
    const detected = detectNigerianNetwork(phoneValue ?? "");
    if (detected && networks?.some((n: { code: string }) => n.code === detected)) {
      setValue("networkCode", detected, { shouldValidate: true });
    }
  }, [phoneValue, networks, setValue]);

  // The typed amount is the airtime face value. The provider discount for this
  // network gives the provider cost, and the markup rule from Products &
  // Pricing is applied on that cost to get what the wallet is charged.
  const enteredAmount = Number(amountText);
  const amountKobo = Number.isFinite(enteredAmount) && enteredAmount > 0 ? Math.round(enteredAmount * 100) : 0;
  const selectedNetwork = watch("networkCode");
  const providerDiscount = airtimeDiscounts[selectedNetwork ?? ""] ?? 0;
  const providerCostKobo = airtimeProviderCost(amountKobo, providerDiscount);
  const payableKobo = pricedTotal(providerCostKobo, pricingRule);
  const marginKobo = payableKobo - providerCostKobo;
  const differenceKobo = payableKobo - amountKobo;
  const availableKobo = wallet ? Number(wallet.available ?? 0) : null;
  const insufficientBalance = amountKobo > 0 && availableKobo !== null && availableKobo < payableKobo;

  const purchaseMutation = useMutation({
    mutationFn: async (data: AirtimeForm) => {
      const { data: result } = await api.post<{
        data: { status: string; transaction?: { id?: string; failureReason?: string | null } };
      }>(
        "/airtime/purchase",
        { networkCode: data.networkCode, phoneNumber: data.phoneNumber, amount: data.amount * 100, pin: data.pin },
        { headers: { "idempotency-key": generateIdempotencyKey() } }
      );
      return result;
    },
    onSuccess: (result) => {
      // A provider rejection also returns HTTP 200 (status: "failed" + refund),
      // so the inner status must be checked before celebrating.
      const status = result?.data?.status;
      const tx = result?.data?.transaction;
      if (status === "success" || status === "existing") {
        toast({ title: "Purchase successful!", description: "Your airtime has been delivered.", variant: "success" });
        if (tx?.id) {
          router.push(`/transactions/${tx.id}`);
        } else {
          setSuccess(true);
          setTimeout(() => { setSuccess(false); reset(); setAmountText(""); }, 12000);
        }
      } else if (status === "failed") {
        toast({
          title: "Purchase failed",
          description: tx?.failureReason || "The provider rejected this purchase. Your wallet has been refunded.",
          variant: "destructive",
        });
      } else {
        toast({ title: "Transaction pending", description: "We are confirming this purchase with the provider. Your transaction page updates automatically.", variant: "default" });
        if (tx?.id) router.push(`/transactions/${tx.id}`);
      }
    },
    onError: (error) => {
      toast({ title: "Purchase failed", description: getApiError(error), variant: "destructive" });
    },
  });

  function onSubmit(data: AirtimeForm) {
    purchaseMutation.mutate(data);
  }

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-emerald-500/10 ring-8 ring-emerald-500/5">
          <CheckCircle2 className="h-10 w-10 text-emerald-500" />
        </span>
        <h2 className="mt-6 text-2xl font-bold tracking-tight">Airtime Purchase Successful!</h2>
        <p className="mt-2 text-muted-foreground">Your airtime has been delivered.</p>
        {receiptId && (
          <Button asChild className="mt-6">
            <Link href={`/transactions/${receiptId}`}>View receipt</Link>
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg space-y-8">
      <div className="flex items-center gap-4">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
          <Smartphone className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Buy Airtime</h1>
          <p className="text-sm text-muted-foreground">Instant top-up for any network</p>
        </div>
      </div>

      <PinRequiredNotice />

      <Card className="border-border/70 shadow-md shadow-black/[0.03]">
        <CardContent className="p-7">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-2">
              <Label>Network</Label>
              {networksLoading ? (
                <p className="text-sm text-muted-foreground">Loading networks...</p>
              ) : (
                <div className="grid grid-cols-4 gap-1.5 sm:gap-2" role="group" aria-label="Network">
                  {networks?.map((n: Record<string, string>) => {
                    const brand = networkBrand(n.code);
                    const active = watch("networkCode") === n.code;
                    return (
                      <button
                        key={n.code}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setValue("networkCode", n.code, { shouldValidate: true })}
                        className={`flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:gap-1.5 sm:rounded-xl sm:px-2 sm:py-3 sm:text-sm ${
                          active
                            ? "border-transparent shadow-sm"
                            : "border-border bg-muted/40 text-foreground hover:bg-muted"
                        }`}
                        style={active && brand ? { backgroundColor: brand.color, color: brand.text } : undefined}
                      >
                        <NetworkLogo code={n.code} className="h-6 w-6 sm:h-8 sm:w-8" />
                        <span>{n.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              {errors.networkCode && <p className="text-sm text-destructive">{errors.networkCode.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="phoneNumber">Phone Number</Label>
              <Input id="phoneNumber" type="tel" placeholder="0803… or +234…" {...register("phoneNumber")} />
              {errors.phoneNumber && <p className="text-sm text-destructive">{errors.phoneNumber.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="amount">Amount (₦)</Label>
              <Input
                id="amount"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="Enter amount"
                value={amountText}
                onChange={(e) => {
                  const next = sanitizeNumericInput(e.target.value);
                  setAmountText(next);
                  setValue("amount", next === "" ? Number.NaN : Number(next), { shouldValidate: true });
                }}
              />
              <div className="flex flex-wrap gap-2">
                {QUICK_AMOUNTS.map((quick) => (
                  <button
                    key={quick}
                    type="button"
                    onClick={() => {
                      setAmountText(String(quick));
                      setValue("amount", quick, { shouldValidate: true });
                    }}
                    className={`rounded-full border px-3 py-1 text-sm font-medium transition-colors ${amountText === String(quick) ? "border-primary bg-primary text-primary-foreground" : "border-border bg-muted/50 text-foreground hover:bg-muted"}`}
                  >
                    {`\u20a6${quick}`}
                  </button>
                ))}
              </div>
              {amountKobo > 0 && (
                <div className="space-y-1">
                  <div className="space-y-1 rounded-lg bg-muted/60 px-3 py-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">Provider cost</span>
                      <span className="text-xs font-medium tabular-nums">{formatNaira(providerCostKobo)}</span>
                    </div>
                    {marginKobo !== 0 && (
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">{marginKobo > 0 ? "Margin" : "Discount"}</span>
                        <span className="text-xs font-medium tabular-nums">
                          {marginKobo > 0 ? "+" : "\u2212"}
                          {formatNaira(Math.abs(marginKobo))}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between border-t border-border/60 pt-1">
                      <span className="text-xs text-muted-foreground">Amount to pay</span>
                      <span className="text-sm font-semibold text-primary">{formatNaira(payableKobo)}</span>
                    </div>
                  </div>
                  {insufficientBalance && (
                    <p className="text-xs font-medium text-destructive">
                      Low balance ({formatNaira(availableKobo ?? 0)}).{" "}
                      <Link href="/wallet" className="underline">Add money</Link>
                    </p>
                  )}
                  {differenceKobo !== 0 && (
                    <p className="whitespace-nowrap text-xs font-bold text-destructive">
                      {differenceKobo > 0
                        ? `A ${formatNaira(differenceKobo)} service fee is added on top.`
                        : `You pay ${formatNaira(-differenceKobo)} less than the airtime value.`}
                    </p>
                  )}
                </div>
              )}
              {errors.amount && <p className="text-sm text-destructive">{errors.amount.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="pin">Transaction PIN</Label>
              <Controller
                control={control}
                name="pin"
                render={({ field }) => (
                  <PinInput
                    id="pin"
                    name={field.name}
                    value={field.value ?? ""}
                    onValueChange={field.onChange}
                    onBlur={field.onBlur}
                    ref={field.ref}
                    placeholder="Enter 4-digit PIN"
                  />
                )}
              />
              {errors.pin && <p className="text-sm text-destructive">{errors.pin.message}</p>}
            </div>

            <Button type="submit" className="w-full" size="lg" disabled={purchaseMutation.isPending || insufficientBalance}>
              {purchaseMutation.isPending ? (
                <>
                  <Loader2 className="animate-spin" />
                  Processing...
                </>
              ) : (
                "Purchase Airtime"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
