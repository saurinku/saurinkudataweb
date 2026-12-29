"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Zap, Loader2, CheckCircle2, AlertTriangle, UserCheck } from "lucide-react";
import { api, getApiError } from "@/lib/api";
import { useServiceVisible } from "@/lib/pricing";
import { ServiceUnavailable } from "@/components/service-unavailable";
import { formatNaira, generateIdempotencyKey, sanitizeNumericInput } from "@/lib/utils";
import { useServiceFee } from "@/lib/pricing";
import { Card, CardContent } from "@/components/ui/card";
import { PinRequiredNotice } from "@/components/purchase/pin-required-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PinInput } from "@/components/ui/pin-input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/components/ui/use-toast";

const electricitySchema = z.object({
  providerCode: z.string().min(1, "Please select a disco"),
  meterType: z.enum(["PREPAID", "POSTPAID"], { required_error: "Please select a meter type" }),
  meterNumber: z.string().min(1, "Meter number is required").max(20),
  amount: z
    .number({ invalid_type_error: "Enter a valid amount" })
    .int()
    .min(1000, "Minimum electricity purchase is ₦1,000"),
  pin: z.string().regex(/^\d{4}$/, "Enter your 4-digit transaction PIN"),
});

type ElectricityForm = z.infer<typeof electricitySchema>;

interface VerificationResult {
  valid: boolean;
  customerName?: string;
  customerAddress?: string;
  meterType?: string;
  error?: string;
}

export default function ElectricityPage() {
  const visible = useServiceVisible("ELECTRICITY");
  if (!visible) return <ServiceUnavailable name="Electricity" />;
  return <ElectricityPageInner />;
}

function ElectricityPageInner() {
  const router = useRouter();
  const [success, setSuccess] = useState(false);
  const [successData, setSuccessData] = useState<{ reference: string; token?: string; units?: string } | null>(null);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [selectedDisco, setSelectedDisco] = useState<string>("");
  const [meterValue, setMeterValue] = useState<string>("");
  const [amountNaira, setAmountNaira] = useState<string>("");
  const [verification, setVerification] = useState<VerificationResult | null>(null);
  const [verifying, setVerifying] = useState(false);
  const serviceFee = useServiceFee("ELECTRICITY");

  const { register, control, handleSubmit, watch, setValue, reset, formState: { errors } } = useForm<ElectricityForm>({
    resolver: zodResolver(electricitySchema),
    defaultValues: {
      providerCode: "",
      meterType: undefined,
      meterNumber: "",
      amount: 0,
      pin: "",
    },
  });

  const { data: discos, isLoading: discosLoading } = useQuery({
    queryKey: ["electricity", "discos"],
    queryFn: async () => {
      const { data } = await api.get("/electricity/discos");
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

  const payMutation = useMutation({
    mutationFn: async (data: ElectricityForm) => {
      const { data: result } = await api.post(
        "/electricity/pay",
        {
          providerCode: data.providerCode,
          meterNumber: data.meterNumber,
          meterType: data.meterType,
          amount: data.amount * 100, // naira → kobo
          pin: data.pin,
        },
        { headers: { "idempotency-key": generateIdempotencyKey() } }
      );
      return result.data; // Extract the actual transaction data from the wrapper
    },
    onSuccess: (result) => {
      const status = result?.status;
      const tx = result?.transaction;
      if (status === "success" || status === "existing") {
        setSuccessData({
          reference: tx?.internalReference,
          token: tx?.metadata?.token,
          units: tx?.metadata?.units,
        });
        setSuccess(true);
        setReceiptId(tx?.id ?? null);
        toast({ title: "Payment successful!", description: "Your electricity bill has been paid.", variant: "success" });
        setTimeout(() => {
          setSuccess(false);
          setSuccessData(null);
          setReceiptId(null);
          reset();
          setSelectedDisco("");
          setMeterValue("");
          setAmountNaira("");
          setVerification(null);
        }, 12000);
      } else if (status === "failed") {
        toast({
          title: "Payment failed",
          description: tx?.failureReason || "Your wallet has been refunded.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Transaction pending",
          description: "We are confirming this payment with the provider. Your transaction page updates automatically.",
          variant: "default",
        });
        if (tx?.id) router.push(`/transactions/${tx.id}`);
      }
    },
    onError: (error) => {
      toast({ title: "Payment failed", description: getApiError(error), variant: "destructive" });
    },
  });

  async function verifyMeterNumber() {
    const meterType = watch("meterType");
    if (!selectedDisco || !meterValue || !meterType) {
      toast({ title: "Missing details", description: "Select a disco and meter type, then enter a meter number first.", variant: "destructive" });
      return;
    }
    setVerifying(true);
    setVerification(null);
    try {
      // Backend now returns RAW API response directly (no {success: true, data: ...} wrapping)
      const rawResponse = await api.post("/electricity/verify", {
        providerCode: selectedDisco,
        meterNumber: meterValue,
        meterType,
      });
      
      // The API returns wrapped response: {success: true, data: {...}}
      const providerResponse = rawResponse.data.data;
      
      // Handle both Pairgate and VTPass response formats
      const isValid = providerResponse.valid === true || providerResponse.code === "000" && !providerResponse.content?.error;
      const errorMessage = providerResponse.error || providerResponse.content?.error || "Could not verify this meter. Check the number and try again.";
      
      setVerification({
        valid: isValid,
        customerName: providerResponse.customerName || providerResponse.content?.customerName,
        customerAddress: providerResponse.customerAddress || providerResponse.content?.customerAddress,
        error: isValid ? undefined : errorMessage,
      });
      
      if (isValid) {
        setValue("meterNumber", meterValue, { shouldValidate: true });
        toast({ title: "Verification successful", description: "Meter number verified successfully.", variant: "success" });
      } else {
        // Show toast for verification errors
        toast({ title: "Verification failed", description: errorMessage, variant: "destructive" });
      }
    } catch (error) {
      // Show toast for network errors
      toast({ title: "Verification failed", description: getApiError(error), variant: "destructive" });
    } finally {
      setVerifying(false);
  }
  }

  function onSubmit(data: ElectricityForm) {
    payMutation.mutate(data);
  }

  const enteredAmount = Number(amountNaira);
  const amountKobo = Number.isFinite(enteredAmount) && enteredAmount > 0 ? Math.round(enteredAmount * 100) : 0;
  const payableKobo = amountKobo > 0 ? amountKobo + serviceFee : 0;
  const availableKobo = wallet ? Number(wallet.available ?? 0) : null;
  const insufficientBalance = payableKobo > 0 && availableKobo !== null && availableKobo < payableKobo;

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-emerald-500/10 ring-8 ring-emerald-500/5">
          <CheckCircle2 className="h-10 w-10 text-emerald-500" />
        </span>
        <h2 className="mt-6 text-2xl font-bold tracking-tight">Payment Successful!</h2>
        <p className="mt-2 text-muted-foreground">Your electricity bill has been paid.</p>
        {receiptId && (
          <Button asChild className="mt-6">
            <Link href={`/transactions/${receiptId}`}>View receipt</Link>
          </Button>
        )}
        {successData?.token && (
          <Card className="mt-6 w-full max-w-md">
            <CardContent className="p-4 text-center">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Prepaid Token</p>
              <p className="mt-1 font-mono text-lg font-bold">{successData.token}</p>
              {successData.units && (
                <p className="mt-1 text-sm text-muted-foreground">{successData.units} units</p>
              )}
              <p className="mt-2 text-xs text-muted-foreground">Ref: {successData.reference}</p>
            </CardContent>
          </Card>
        )}
    </div>
  );
  }

  return (
    <div className="mx-auto max-w-lg space-y-8">
      <div className="flex items-center gap-4">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
          <Zap className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Electricity</h1>
          <p className="text-sm text-muted-foreground">Prepaid & postpaid bills for all Discos</p>
        </div>
      </div>

      <PinRequiredNotice />

      <Card className="border-border/70 shadow-md shadow-black/[0.03]">
        <CardContent className="p-7">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label>Disco (Provider)</Label>
              <Select
                value={selectedDisco}
                onValueChange={(val) => {
                  setSelectedDisco(val);
                  setVerification(null);
                  setValue("providerCode", val, { shouldValidate: true });
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder={discosLoading ? "Loading..." : "Select disco"} />
                </SelectTrigger>
                <SelectContent>
                  {discos?.map((d: Record<string, string>) => (
                    <SelectItem key={d.code} value={d.code}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.providerCode && <p className="text-sm text-destructive">{errors.providerCode.message}</p>}
            </div>

            <div className="space-y-2">
              <Label>Meter Type</Label>
              <Select
                value={watch("meterType")}
                onValueChange={(val) => {
                  setValue("meterType", val as "PREPAID" | "POSTPAID", { shouldValidate: true });
                  setVerification(null);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select meter type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PREPAID">Prepaid</SelectItem>
                  <SelectItem value="POSTPAID">Postpaid</SelectItem>
                </SelectContent>
              </Select>
              {errors.meterType && <p className="text-sm text-destructive">{errors.meterType.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="meterNumber">Meter Number</Label>
              <div className="flex gap-2">
                <Input
                  id="meterNumber"
                  placeholder="e.g. 12345678901"
                  value={meterValue}
                  onChange={(e) => {
                    setMeterValue(e.target.value);
                    setVerification(null);
                    setValue("meterNumber", e.target.value);
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={verifyMeterNumber}
                  disabled={verifying || !selectedDisco || !meterValue || !watch("meterType")}
                >
                  {verifying ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserCheck className="h-4 w-4" />}
                  Verify
                </Button>
              </div>
              {verification && (
                <div className="flex items-start gap-2 rounded-md border p-3 text-sm">
                  {verification.valid ? (
                    <>
                      <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <div>
                        <p className="font-medium">{verification.customerName}</p>
                        {verification.customerAddress && (
                          <p className="text-muted-foreground">{verification.customerAddress}</p>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <p className="text-muted-foreground">
                        {verification.error || "Could not verify this meter. Check the number and try again."}
                      </p>
                    </>
                  )}
                </div>
              )}
              {errors.meterNumber && <p className="text-sm text-destructive">{errors.meterNumber.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="amount">Amount (₦)</Label>
              <Input
                id="amount"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="e.g. 5000"
                value={amountNaira}
                onChange={(e) => {
                  const next = sanitizeNumericInput(e.target.value);
                  setAmountNaira(next);
                  setValue("amount", next === "" ? 0 : Number(next));
                }}
              />
              <p className="whitespace-nowrap text-xs font-bold text-destructive">
                {serviceFee > 0 && (
                  <>A {formatNaira(serviceFee)} service fee is added on top. </>
                )}
                Minimum purchase is ₦1,000.
              </p>
              {insufficientBalance && (
                <p className="text-xs font-medium text-destructive">
                  Low balance ({formatNaira(availableKobo ?? 0)}).{" "}
                  <Link href="/wallet" className="underline">Add money</Link>
                </p>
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

            <Button type="submit" className="w-full" size="lg" disabled={payMutation.isPending || !selectedDisco || insufficientBalance}>
              {payMutation.isPending ? (
                <>
                  <Loader2 className="animate-spin" />
                  Processing...
                </>
              ) : (
                "Pay Bill"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}