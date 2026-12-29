"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Tv, Loader2, CheckCircle2, AlertTriangle, UserCheck } from "lucide-react";
import { api, getApiError } from "@/lib/api";
import { useServiceVisible } from "@/lib/pricing";
import { ServiceUnavailable } from "@/components/service-unavailable";
import { formatNaira, generateIdempotencyKey } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { PinRequiredNotice } from "@/components/purchase/pin-required-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PinInput } from "@/components/ui/pin-input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/components/ui/use-toast";

const cableSchema = z.object({
  providerCode: z.string().min(1, "Please select a provider"),
  smartcardNumber: z.string().min(1, "Smartcard number is required").max(20),
  planId: z.string().min(1, "Please select a plan"),
  pin: z.string().regex(/^\d{4}$/, "Enter your 4-digit transaction PIN"),
});

type CableForm = z.infer<typeof cableSchema>;

interface VerificationResult {
  valid: boolean;
  customerName?: string;
  customerAddress?: string;
  error?: string;
}

export default function CablePage() {
  const visible = useServiceVisible("CABLE");
  if (!visible) return <ServiceUnavailable name="Cable TV" />;
  return <CablePageInner />;
}

function CablePageInner() {
  const router = useRouter();
  const [success, setSuccess] = useState(false);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<string>("");
  const [smartcardValue, setSmartcardValue] = useState<string>("");
  const [verification, setVerification] = useState<VerificationResult | null>(null);
  const [verifying, setVerifying] = useState(false);

  const { data: providers, isLoading: providersLoading } = useQuery({
    queryKey: ["cable", "providers"],
    queryFn: async () => {
      const { data } = await api.get("/cable/providers");
      return data.data;
    },
  });

  const { data: plans, isLoading: plansLoading } = useQuery({
    queryKey: ["cable", "plans", selectedProvider],
    queryFn: async () => {
      const { data } = await api.get(`/cable/plans?providerCode=${selectedProvider}`);
      return data.data;
    },
    enabled: !!selectedProvider,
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
  } = useForm<CableForm>({
    resolver: zodResolver(cableSchema),
  });

  const subscribeMutation = useMutation({
    mutationFn: async (data: CableForm) => {
      const { data: result } = await api.post<{
        data: { status: string; transaction?: { id?: string; failureReason?: string | null } };
      }>(
        "/cable/subscribe",
        {
          providerCode: data.providerCode,
          smartcardNumber: data.smartcardNumber,
          planId: data.planId,
          pin: data.pin,
        },
        { headers: { "idempotency-key": generateIdempotencyKey() } }
      );
      return result;
    },
    onSuccess: (result) => {
      const status = result?.data?.status;
      const tx = result?.data?.transaction;
      if (status === "success" || status === "existing") {
        toast({ title: "Subscription successful!", description: "Your cable TV has been activated.", variant: "success" });
        if (tx?.id) {
          router.push(`/transactions/${tx.id}`);
        } else {
          setSuccess(true);
          setTimeout(() => {
            setSuccess(false);
            reset();
            setSelectedProvider("");
            setSmartcardValue("");
            setVerification(null);
          }, 12000);
        }
      } else if (status === "failed") {
        toast({
          title: "Subscription failed",
          description: tx?.failureReason || "Your wallet has been refunded.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Transaction pending",
          description: "We are confirming this subscription with the provider. Your transaction page updates automatically.",
          variant: "default",
        });
        if (tx?.id) router.push(`/transactions/${tx.id}`);
      }
    },
    onError: (error) => {
      toast({ title: "Subscription failed", description: getApiError(error), variant: "destructive" });
    },
  });

  async function verifySmartcard() {
    if (!selectedProvider || !smartcardValue) {
      toast({ title: "Missing details", description: "Select a provider and enter a smartcard number first.", variant: "destructive" });
      return;
    }
    setVerifying(true);
    setVerification(null);
    try {
      // Backend now returns RAW API response directly (no {success: true, data: ...} wrapping)
      const rawResponse = await api.post("/cable/verify", {
        providerCode: selectedProvider,
        smartcardNumber: smartcardValue,
      });
      
      // The response from the API is already the raw provider response
      const providerResponse = rawResponse.data;
      
      // Handle both Pairgate and VTPass response formats
      const isValid = providerResponse.valid === true || providerResponse.code === "000" && !providerResponse.content?.error;
      const errorMessage = providerResponse.error || providerResponse.content?.error || "Could not verify this smartcard. Check the number and try again.";
      
      setVerification({
        valid: isValid,
        customerName: providerResponse.customerName || providerResponse.content?.customerName,
        customerAddress: providerResponse.customerAddress || providerResponse.content?.customerAddress,
        error: isValid ? undefined : errorMessage,
      });
      
      if (isValid) {
        setValue("smartcardNumber", smartcardValue, { shouldValidate: true });
        toast({ title: "Verification successful", description: "Smartcard number verified successfully.", variant: "success" });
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

  function onSubmit(data: CableForm) {
    subscribeMutation.mutate(data);
  }

  const selectedPlan = plans?.find(
    (p: Record<string, unknown>) => String(p.id) === String(watch("planId"))
  ) as { sellingPrice?: number } | undefined;
  const planPriceKobo = Number(selectedPlan?.sellingPrice ?? 0);
  const availableKobo = wallet ? Number(wallet.available ?? 0) : null;
  const insufficientBalance =
    Number.isFinite(planPriceKobo) &&
    planPriceKobo > 0 &&
    availableKobo !== null &&
    availableKobo < planPriceKobo;

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-emerald-500/10 ring-8 ring-emerald-500/5">
          <CheckCircle2 className="h-10 w-10 text-emerald-500" />
        </span>
        <h2 className="mt-6 text-2xl font-bold tracking-tight">Subscription Successful!</h2>
        <p className="mt-2 text-muted-foreground">Your cable TV plan has been activated.</p>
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
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
          <Tv className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Cable TV</h1>
          <p className="text-sm text-muted-foreground">DStv, GOtv and Startimes subscriptions</p>
        </div>
      </div>

      <PinRequiredNotice />

      <Card className="border-border/70 shadow-md shadow-black/[0.03]">
        <CardContent className="p-7">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label>Provider</Label>
              <Select
                value={selectedProvider}
                onValueChange={(val) => {
                  setSelectedProvider(val);
                  setVerification(null);
                  setValue("providerCode", val, { shouldValidate: true });
                  setValue("planId", "", { shouldValidate: true });
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder={providersLoading ? "Loading..." : "Select provider"} />
                </SelectTrigger>
                <SelectContent>
                  {providers?.map((p: Record<string, string>) => (
                    <SelectItem key={p.code} value={p.code}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.providerCode && <p className="text-sm text-destructive">{errors.providerCode.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="smartcardNumber">Smartcard Number</Label>
              <div className="flex gap-2">
                <Input
                  id="smartcardNumber"
                  placeholder="e.g. 1234567890"
                  value={smartcardValue}
                  onChange={(e) => {
                    setSmartcardValue(e.target.value);
                    setVerification(null);
                  }}
                  onBlur={() => setValue("smartcardNumber", smartcardValue)}
                />
                <Button type="button" variant="outline" onClick={verifySmartcard} disabled={verifying || !selectedProvider || !smartcardValue}>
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
                        {verification.error || "Could not verify this smartcard. Check the number and try again."}
                      </p>
                    </>
                  )}
                </div>
              )}
              {errors.smartcardNumber && <p className="text-sm text-destructive">{errors.smartcardNumber.message}</p>}
            </div>

            <div className="space-y-2">
              <Label>Plan</Label>
              <Select
                value={watch("planId")}
                onValueChange={(val) => setValue("planId", val, { shouldValidate: true })}
                disabled={!selectedProvider}
              >
                <SelectTrigger>
                  <SelectValue placeholder={plansLoading ? "Loading plans..." : "Select a plan"} />
                </SelectTrigger>
                <SelectContent>
                  {plans?.map((plan: Record<string, unknown>) => (
                    <SelectItem key={plan.id as string} value={plan.id as string}>
                      {plan.name as string} — {formatNaira((plan.sellingPrice as number) ?? 0)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.planId && <p className="text-sm text-destructive">{errors.planId.message}</p>}
              {insufficientBalance && (
                <p className="text-xs font-medium text-destructive">
                  Low balance ({formatNaira(availableKobo ?? 0)}).{" "}
                  <Link href="/wallet" className="underline">Add money</Link>
                </p>
              )}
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

            <Button type="submit" className="w-full" size="lg" disabled={subscribeMutation.isPending || !selectedProvider || insufficientBalance}>
              {subscribeMutation.isPending ? (
                <>
                  <Loader2 className="animate-spin" />
                  Processing...
                </>
              ) : (
                "Subscribe"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}