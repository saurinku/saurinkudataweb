"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Car, Loader2, CheckCircle2, FileBadge } from "lucide-react";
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

const insuranceSchema = z.object({
  productCode: z.string().min(1, "Please select a product"),
  variationCode: z.string().min(1, "Please select a cover type"),
  plateNumber: z.string().min(2, "Plate number is required").max(15),
  insuredName: z.string().min(2, "Owner name is required").max(100),
  chassisNumber: z.string().min(5, "Chassis number is required").max(30),
  engineCapacity: z.string().min(1, "Engine capacity is required").max(10),
  vehicleMake: z.string().min(1, "Vehicle make is required").max(10),
  vehicleModel: z.string().min(1, "Vehicle model is required").max(10),
  vehicleColor: z.string().min(1, "Vehicle color is required").max(10),
  yearOfMake: z.string().regex(/^\d{4}$/, "Enter a 4-digit year"),
  stateCode: z.string().min(1, "State is required").max(10),
  lgaCode: z.string().min(1, "LGA is required").max(10),
  phoneNumber: z.string().min(10, "Enter a valid phone number").max(15),
  pin: z.string().regex(/^\d{4}$/, "Enter your 4-digit transaction PIN"),
});

type InsuranceForm = z.infer<typeof insuranceSchema>;

interface InsuranceOption {
  id: string;
  productCode: string;
  variationCode: string;
  name: string;
  sellingPrice: number; // kobo
}

interface CodeOption {
  code: string;
  name: string;
}

export default function InsurancePage() {
  const visible = useServiceVisible("INSURANCE");
  if (!visible) return <ServiceUnavailable name="Insurance" />;
  return <InsurancePageInner />;
}

function InsurancePageInner() {
  const router = useRouter();
  const [success, setSuccess] = useState(false);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<{ reference: string; certUrl?: string | null } | null>(null);
  const [selectedOption, setSelectedOption] = useState<string>("");
  const [stateCode, setStateCode] = useState<string>("");

  const { data: options, isLoading: optionsLoading } = useQuery({
    queryKey: ["insurance", "options"],
    queryFn: async () => {
      const { data } = await api.get("/insurance/options");
      return data.data as InsuranceOption[];
    },
  });

  const { data: wallet } = useQuery({
    queryKey: ["wallet"],
    queryFn: async () => {
      const { data } = await api.get("/wallet");
      return data.data as { available: number };
    },
  });

  // Vehicle reference data from the aggregator (colors, engine capacity,
  // states, LGAs, brands, models). Served via a settings endpoint.
  const { data: vehicleOptions } = useQuery({
    queryKey: ["insurance", "vehicle-options", stateCode],
    queryFn: async () => {
      const { data } = await api.get(`/insurance/vehicle-options?stateCode=${encodeURIComponent(stateCode)}`);
      return data.data as {
        colors: CodeOption[];
        engineCapacities: CodeOption[];
        states: CodeOption[];
        lgas: CodeOption[];
        brands: CodeOption[];
        models: CodeOption[];
      };
    },
    enabled: true,
  });

  const {
    register,
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<InsuranceForm>({
    resolver: zodResolver(insuranceSchema),
    defaultValues: {},
  });

  const purchaseMutation = useMutation({
    mutationFn: async (data: InsuranceForm) => {
      const { data: result } = await api.post(
        "/insurance/purchase",
        {
          productCode: data.productCode,
          variationCode: data.variationCode,
          plateNumber: data.plateNumber,
          insuredName: data.insuredName,
          chassisNumber: data.chassisNumber,
          engineCapacity: data.engineCapacity,
          vehicleMake: data.vehicleMake,
          vehicleModel: data.vehicleModel,
          vehicleColor: data.vehicleColor,
          yearOfMake: data.yearOfMake,
          stateCode: data.stateCode,
          lgaCode: data.lgaCode,
          phoneNumber: data.phoneNumber,
          pin: data.pin,
        },
        { headers: { "idempotency-key": generateIdempotencyKey() } }
      );
      return result;
    },
    onSuccess: (result) => {
      const payload = (result as { data?: { status?: string; transaction?: { id?: string; internalReference?: string; failureReason?: string | null; metadata?: { certUrl?: string } } } })?.data;
      if (payload?.status === "success" || payload?.status === "existing") {
        setSuccessData({ reference: payload.transaction?.internalReference ?? "", certUrl: payload.transaction?.metadata?.certUrl });
        setSuccess(true);
        setReceiptId(payload.transaction?.id ?? null);
        toast({ title: "Purchase successful!", description: "Your insurance certificate is ready.", variant: "success" });
        setTimeout(() => { setSuccess(false); setSuccessData(null); setReceiptId(null); reset(); setSelectedOption(""); }, 12000);
      } else if (payload?.status === "failed") {
        toast({
          title: "Purchase failed",
          description: payload.transaction?.failureReason || "The provider rejected this purchase. Your wallet has been refunded.",
          variant: "destructive",
        });
      } else {
        toast({ title: "Transaction pending", description: "We are confirming this purchase with the provider. Your transaction page updates automatically.", variant: "default" });
        if (payload?.transaction?.id) router.push(`/transactions/${payload.transaction.id}`);
      }
    },
    onError: (error) => {
      toast({ title: "Purchase failed", description: getApiError(error), variant: "destructive" });
    },
  });

  function onSubmit(data: InsuranceForm) {
    purchaseMutation.mutate(data);
  }

  const selectedOptionData = options?.find((o) => o.id === selectedOption);
  const planPriceKobo = Number(selectedOptionData?.sellingPrice ?? 0);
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
        <h2 className="mt-6 text-2xl font-bold tracking-tight">Insurance Purchased!</h2>
        <p className="mt-2 text-muted-foreground">Your third-party motor insurance is active.</p>
        {receiptId && (
          <Button asChild className="mt-6">
            <Link href={`/transactions/${receiptId}`}>View receipt</Link>
          </Button>
        )}
        {successData && (
          <Card className="mt-6 w-full max-w-md">
            <CardContent className="p-5 space-y-3">
              {successData.certUrl && (
                <a
                  href={successData.certUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 rounded-lg border p-3 text-sm font-medium transition-colors hover:bg-muted"
                >
                  <FileBadge className="h-4 w-4 text-emerald-600" />
                  Download insurance certificate
                </a>
              )}
              <p className="text-xs text-muted-foreground">Ref: {successData.reference}</p>
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg space-y-8">
      <div className="flex items-center gap-4">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-500/10 text-orange-600 dark:text-orange-400">
          <Car className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Insurance</h1>
          <p className="text-sm text-muted-foreground">Third-party motor insurance in a few clicks</p>
        </div>
      </div>

      <PinRequiredNotice />

      <Card className="border-border/70 shadow-md shadow-black/[0.03]">
        <CardContent className="p-7">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label>Cover Type</Label>
              <Select
                value={selectedOption}
                onValueChange={(val) => {
                  setSelectedOption(val);
                  const option = options?.find((o) => o.id === val);
                  if (option) {
                    setValue("productCode", option.productCode);
                    setValue("variationCode", option.variationCode);
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder={optionsLoading ? "Loading..." : "Select cover type"} />
                </SelectTrigger>
                <SelectContent>
                  {options?.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.name} — {formatNaira(o.sellingPrice)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.variationCode && <p className="text-sm text-destructive">{errors.variationCode.message}</p>}
              {insufficientBalance && (
                <p className="text-xs font-medium text-destructive">
                  Low balance ({formatNaira(availableKobo ?? 0)}).{" "}
                  <Link href="/wallet" className="underline">Add money</Link>
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="plateNumber">Plate Number</Label>
                <Input
                  id="plateNumber"
                  placeholder="e.g. ABC123XY"
                  {...register("plateNumber")}
                  className="uppercase"
                />
                {errors.plateNumber && <p className="text-sm text-destructive">{errors.plateNumber.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="yearOfMake">Year of Make</Label>
                <Input id="yearOfMake" placeholder="e.g. 2019" {...register("yearOfMake")} />
                {errors.yearOfMake && <p className="text-sm text-destructive">{errors.yearOfMake.message}</p>}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="insuredName">Owner's Full Name</Label>
              <Input id="insuredName" placeholder="e.g. John Okafor" {...register("insuredName")} />
              {errors.insuredName && <p className="text-sm text-destructive">{errors.insuredName.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="chassisNumber">Chassis Number</Label>
              <Input id="chassisNumber" placeholder="e.g. JH4KA7561PC008269" {...register("chassisNumber")} />
              {errors.chassisNumber && <p className="text-sm text-destructive">{errors.chassisNumber.message}</p>}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Engine Capacity</Label>
                <Select onValueChange={(v) => setValue("engineCapacity", v, { shouldValidate: true })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    {vehicleOptions?.engineCapacities?.map((c) => (
                      <SelectItem key={c.code} value={c.code}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.engineCapacity && <p className="text-sm text-destructive">{errors.engineCapacity.message}</p>}
              </div>
              <div className="space-y-2">
                <Label>Vehicle Color</Label>
                <Select onValueChange={(v) => setValue("vehicleColor", v, { shouldValidate: true })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    {vehicleOptions?.colors?.map((c) => (
                      <SelectItem key={c.code} value={c.code}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.vehicleColor && <p className="text-sm text-destructive">{errors.vehicleColor.message}</p>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Vehicle Make</Label>
                <Select onValueChange={(v) => { setValue("vehicleMake", v, { shouldValidate: true }); }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    {vehicleOptions?.brands?.map((c) => (
                      <SelectItem key={c.code} value={c.code}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.vehicleMake && <p className="text-sm text-destructive">{errors.vehicleMake.message}</p>}
              </div>
              <div className="space-y-2">
                <Label>Model</Label>
                <Select onValueChange={(v) => setValue("vehicleModel", v, { shouldValidate: true })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    {vehicleOptions?.models?.map((c) => (
                      <SelectItem key={c.code} value={c.code}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.vehicleModel && <p className="text-sm text-destructive">{errors.vehicleModel.message}</p>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>State</Label>
                <Select
                  value={stateCode}
                  onValueChange={(v) => {
                    setStateCode(v);
                    setValue("stateCode", v, { shouldValidate: true });
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    {vehicleOptions?.states?.map((c) => (
                      <SelectItem key={c.code} value={c.code}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.stateCode && <p className="text-sm text-destructive">{errors.stateCode.message}</p>}
              </div>
              <div className="space-y-2">
                <Label>LGA</Label>
                <Select onValueChange={(v) => setValue("lgaCode", v, { shouldValidate: true })}>
                  <SelectTrigger>
                    <SelectValue placeholder={stateCode ? "Select" : "Select state first"} />
                  </SelectTrigger>
                  <SelectContent>
                    {vehicleOptions?.lgas?.map((c) => (
                      <SelectItem key={c.code} value={c.code}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.lgaCode && <p className="text-sm text-destructive">{errors.lgaCode.message}</p>}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="phoneNumber">Phone Number</Label>
              <Input id="phoneNumber" placeholder="e.g. 08012345678" {...register("phoneNumber")} />
              {errors.phoneNumber && <p className="text-sm text-destructive">{errors.phoneNumber.message}</p>}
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

            <Button type="submit" className="w-full" size="lg" disabled={purchaseMutation.isPending || !selectedOption || insufficientBalance}>
              {purchaseMutation.isPending ? (
                <>
                  <Loader2 className="animate-spin" />
                  Processing...
                </>
              ) : (
                "Buy Insurance"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
