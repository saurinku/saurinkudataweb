"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Wifi, Loader2, CheckCircle2 } from "lucide-react";
import { api, getApiError } from "@/lib/api";
import { useServiceVisible } from "@/lib/pricing";
import { ServiceUnavailable } from "@/components/service-unavailable";
import { detectNigerianNetwork, formatNaira, generateIdempotencyKey, normalizePhoneNumber } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { PinRequiredNotice } from "@/components/purchase/pin-required-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PinInput } from "@/components/ui/pin-input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { NetworkLogo, networkBrand } from "@/components/network-logo";
import { toast } from "@/components/ui/use-toast";

const dataSchema = z.object({
  networkCode: z.string().min(1, "Please select a network"),
  phoneNumber: z
    .string()
    .transform(normalizePhoneNumber)
    .refine((value) => /^\+?[1-9]\d{6,14}$/.test(value), "Enter a valid phone number"),
  planId: z.string().min(1, "Please select a plan"),
  pin: z.string().regex(/^\d{4}$/, "Enter your 4-digit transaction PIN"),
});

type DataForm = z.infer<typeof dataSchema>;

/** Normalise a plan's validity text ("30 days", "1 Month", "2 weeks", "365 days") to days. */
function validityInDays(validity?: string | null): number | null {
  const match = String(validity ?? "")
    .toLowerCase()
    .match(/(\d+)\s*(day|days|week|weeks|month|months|year|years)/);
  if (!match) return null;
  const value = Number(match[1]);
  if (match[2].startsWith("week")) return value * 7;
  if (match[2].startsWith("month")) return value * 30;
  if (match[2].startsWith("year")) return value * 365;
  return value;
}

/** Human label for a validity day count. */
function validityLabel(days: number): string {
  return days === 1 ? "1 day" : `${days} days`;
}

export default function DataPage() {
  const visible = useServiceVisible("DATA");
  if (!visible) return <ServiceUnavailable name="Data" />;
  return <DataPageInner />;
}

function DataPageInner() {
  const router = useRouter();
  const [success, setSuccess] = useState(false);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [selectedNetwork, setSelectedNetwork] = useState<string>("");
  const [selectedValidity, setSelectedValidity] = useState<number | null>(null);
  const [selectedPlanType, setSelectedPlanType] = useState<string>('');

  const { data: networks, isLoading: networksLoading } = useQuery({
    queryKey: ["data", "networks"],
    queryFn: async () => {
      const { data } = await api.get("/data/networks");
      return data.data;
    },
  });

  const { data: plans, isLoading: plansLoading } = useQuery({
    queryKey: ["data", "plans", selectedNetwork],
    queryFn: async () => {
      const { data } = await api.get(`/data/plans?network=${selectedNetwork}`);
      return data.data;
    },
    enabled: !!selectedNetwork,
  });

  const { data: wallet } = useQuery({
    queryKey: ["wallet"],
    queryFn: async () => {
      const { data } = await api.get("/wallet");
      return data.data as { available: number };
    },
  });

  const { register, control, handleSubmit, watch, reset, setValue, formState: { errors } } = useForm<DataForm>({
    resolver: zodResolver(dataSchema),
  });

  const selectedNetworkCode = watch("networkCode");
  const phoneValue = watch("phoneNumber") ?? "";
  const detectedNetwork = detectNigerianNetwork(phoneValue);

  // Auto-select the network from the phone prefix, like the airtime page.
  useEffect(() => {
    if (!detectedNetwork) return;
    if (!networks?.some((n: { code: string }) => n.code === detectedNetwork)) return;
    if (selectedNetwork === detectedNetwork) return;
    setSelectedNetwork(detectedNetwork);
    setValue("networkCode", detectedNetwork, { shouldValidate: true });
    setValue("planId", "", { shouldValidate: true });
    setSelectedValidity(null);
    setSelectedPlanType('');
  }, [detectedNetwork, networks, selectedNetwork, setValue]);
  const networkMismatch = Boolean(detectedNetwork && selectedNetworkCode && detectedNetwork !== selectedNetworkCode);
  const networkName = (code?: string | null) =>
    networks?.find((n: { code: string; name: string }) => n.code === code)?.name ?? code ?? "";

  interface PlanData { id: string; name?: string; price?: number; validity?: string; planType?: string; volume?: string }
  const allPlans = (plans ?? []) as PlanData[];
  const planTypes = Array.from(
    new Set(allPlans.map((plan) => plan.planType).filter((type): type is string => Boolean(type)))
  );
  const validityOptions = Array.from(
    new Set(
      allPlans
        .map((plan) => validityInDays(plan.validity))
        .filter((days): days is number => days !== null && days > 0)
    )
  ).sort((a, b) => a - b);
  const filteredPlans = allPlans.filter((plan) => {
    if (selectedPlanType && (plan.planType ?? '') !== selectedPlanType) return false;
    if (selectedValidity === null) return true;
    return validityInDays(plan.validity) === selectedValidity;
  });

  const selectedPlanId = watch("planId");
  const selectedPlan = ((plans ?? []) as PlanData[]).find((plan) => String(plan.id) === String(selectedPlanId));
  const planPriceKobo = Number(selectedPlan?.price ?? 0);
  const availableKobo = wallet ? Number(wallet.available ?? 0) : null;
  const insufficientBalance =
    Number.isFinite(planPriceKobo) && planPriceKobo > 0 && availableKobo !== null && availableKobo < planPriceKobo;

  const purchaseMutation = useMutation({
    mutationFn: async (data: DataForm) => {
      const { data: result } = await api.post<{
        data: { status: string; transaction?: { id?: string; failureReason?: string | null } };
      }>(
        "/data/purchase",
        { networkCode: data.networkCode, phoneNumber: data.phoneNumber, planId: data.planId, pin: data.pin },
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
        toast({ title: "Purchase successful!", description: "Your data has been delivered.", variant: "success" });
        if (tx?.id) {
          router.push(`/transactions/${tx.id}`);
        } else {
          setSuccess(true);
          setTimeout(() => { setSuccess(false); reset(); setSelectedNetwork(""); setSelectedValidity(null); }, 12000);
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

  function onSubmit(data: DataForm) {
    purchaseMutation.mutate(data);
  }

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-emerald-500/10 ring-8 ring-emerald-500/5">
          <CheckCircle2 className="h-10 w-10 text-emerald-500" />
        </span>
        <h2 className="mt-6 text-2xl font-bold tracking-tight">Data Purchase Successful!</h2>
        <p className="mt-2 text-muted-foreground">Your data bundle has been activated.</p>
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
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/10 text-violet-600 dark:text-violet-400">
          <Wifi className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Buy Data</h1>
          <p className="text-sm text-muted-foreground">Data bundles for any network</p>
        </div>
      </div>

      <PinRequiredNotice />

      <Card className="border-border/70 shadow-md shadow-black/[0.03]">
        <CardContent className="p-7">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label>Network</Label>
              {networksLoading ? (
                <p className="text-sm text-muted-foreground">Loading networks...</p>
              ) : (
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2" role="group" aria-label="Network">
                  {networks?.map((n: Record<string, string>) => {
                    const brand = networkBrand(n.code);
                    const active = selectedNetwork === n.code;
                    return (
                      <button
                        key={n.code}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setSelectedNetwork(n.code);
                          setValue("networkCode", n.code, { shouldValidate: true });
                          setValue("planId", "", { shouldValidate: true });
                          setSelectedValidity(null);
                          setSelectedPlanType('');
                        }}
                        className={`flex flex-col items-center gap-1 rounded-lg border px-2 py-2 text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:gap-1.5 sm:rounded-xl sm:py-3 sm:text-sm ${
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
              {networkMismatch && (
                <p className="text-sm text-amber-600 dark:text-amber-400">
                  This number looks like {networkName(detectedNetwork)}, but you selected {networkName(selectedNetworkCode)}. Check the network before you buy.
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Data Plan</Label>
              {selectedNetwork && planTypes.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {['', ...planTypes].map((type) => (
                    <button
                      key={type || 'all'}
                      type="button"
                      onClick={() => {
                        setSelectedPlanType(type);
                        setValue("planId", "", { shouldValidate: true });
                      }}
                      className={`rounded-full border px-3 py-1 text-sm font-medium transition-colors ${selectedPlanType === type ? "border-primary bg-primary text-primary-foreground" : "border-border bg-muted/50 text-foreground hover:bg-muted"}`}
                    >
                      {type || "All"}
                    </button>
                  ))}
                </div>
              )}
              <Select
                value={watch("planId")}
                onValueChange={(val) => setValue("planId", val, { shouldValidate: true })}
                disabled={!selectedNetwork}
              >
                <SelectTrigger>
                  <SelectValue placeholder={plansLoading ? "Loading plans..." : "Select a plan"} />
                </SelectTrigger>
                <SelectContent>
                  {filteredPlans?.map((plan: PlanData, index: number) => (
                    <SelectItem
                      key={plan.id != null ? `data-plan-${index}-${plan.id}` : `data-plan-${index}`}
                      value={plan.id != null ? String(plan.id) : ''}
                    >
                      {plan.name != null ? String(plan.name) : 'Unnamed plan'}
                      — {formatNaira(plan.price != null ? Number(plan.price) : 0)} ({
                        plan.validity != null && String(plan.validity).trim() !== '' ? String(plan.validity) : 'validity not stated'
                      })
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedNetwork && !plansLoading && filteredPlans.length === 0 && (
                <p className="text-sm text-muted-foreground">No plans match these filters. Try All.</p>
              )}
              {selectedPlan && (
                <p className="text-xs text-muted-foreground">
                  Validity: {selectedPlan.validity && String(selectedPlan.validity).trim() !== '' ? String(selectedPlan.validity) : 'not stated'}
                  {selectedPlan.planType ? ` · Type: ${selectedPlan.planType}` : ""}
                </p>
              )}
              {errors.planId && <p className="text-sm text-destructive">{errors.planId.message}</p>}
              {insufficientBalance && (
                <p className="text-xs font-medium text-destructive">
                  Low balance ({formatNaira(availableKobo ?? 0)}).{" "}
                  <Link href="/wallet" className="underline">Add money</Link>
                </p>
              )}
            </div>

            {selectedNetwork && validityOptions.length > 0 && (
              <div className="space-y-2">
                <Label>Validity</Label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedValidity(null);
                      setValue("planId", "", { shouldValidate: true });
                    }}
                    className={`rounded-full border px-3 py-1 text-sm font-medium transition-colors ${selectedValidity === null ? "border-primary bg-primary text-primary-foreground" : "border-border bg-muted/50 text-foreground hover:bg-muted"}`}
                  >
                    All
                  </button>
                  {validityOptions.map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => {
                        setSelectedValidity(days);
                        setValue("planId", "", { shouldValidate: true });
                      }}
                      className={`rounded-full border px-3 py-1 text-sm font-medium transition-colors ${selectedValidity === days ? "border-primary bg-primary text-primary-foreground" : "border-border bg-muted/50 text-foreground hover:bg-muted"}`}
                    >
                      {validityLabel(days)}
                    </button>
                  ))}
                </div>
              </div>
            )}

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

            <Button type="submit" className="w-full" size="lg" disabled={purchaseMutation.isPending || !selectedNetwork || insufficientBalance}>
              {purchaseMutation.isPending ? (
                <>
                  <Loader2 className="animate-spin" />
                  Processing...
                </>
              ) : (
                "Purchase Data"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
