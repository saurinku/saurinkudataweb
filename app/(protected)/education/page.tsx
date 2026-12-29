"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { GraduationCap, Loader2, CheckCircle2, AlertTriangle, KeyRound } from "lucide-react";
import { api, getApiError } from "@/lib/api";
import { useServiceVisible } from "@/lib/pricing";
import { ServiceUnavailable } from "@/components/service-unavailable";
import { formatNaira, generateIdempotencyKey, sanitizeNumericInput } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { PinRequiredNotice } from "@/components/purchase/pin-required-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PinInput } from "@/components/ui/pin-input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/components/ui/use-toast";

const educationSchema = z.object({
  productCode: z.string().min(1, "Please select a product"),
  variationCode: z.string().min(1, "Please select a product"),
  phoneNumber: z.string().min(10, "Enter a valid phone number").max(15),
  quantity: z.number().int().min(1).max(10).optional(),
  pin: z.string().regex(/^\d{4}$/, "Enter your 4-digit transaction PIN"),
});

type EducationForm = z.infer<typeof educationSchema>;

interface EducationProduct {
  id: string;
  productCode: string;
  variationCode: string;
  name: string;
  sellingPrice: number; // kobo
}

export default function EducationPage() {
  const visible = useServiceVisible("EDUCATION");
  if (!visible) return <ServiceUnavailable name="Education (WAEC)" />;
  return <EducationPageInner />;
}

function EducationPageInner() {
  const router = useRouter();
  const [success, setSuccess] = useState(false);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<{
    reference: string;
    cards?: Array<{ serial?: string | null; pin?: string | null }>;
    pin?: string | null;
    purchasedCode?: string | null;
  } | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<string>("");
  const [quantityText, setQuantityText] = useState<string>("1");

  const { data: products, isLoading: productsLoading } = useQuery({
    queryKey: ["education", "products"],
    queryFn: async () => {
      const { data } = await api.get("/education/products");
      return data.data as EducationProduct[];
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
    reset,
    formState: { errors },
  } = useForm<EducationForm>({
    resolver: zodResolver(educationSchema),
    defaultValues: { quantity: 1 },
  });

  useEffect(() => {
    if (selectedProduct && products) {
      const p = products.find((x) => x.id === selectedProduct);
      if (p) {
        setValue("productCode", p.productCode, { shouldValidate: true });
        setValue("variationCode", p.variationCode, { shouldValidate: true });
      }
    }
  }, [selectedProduct, products, setValue]);

  const purchaseMutation = useMutation({
    mutationFn: async (data: EducationForm) => {
      const { data: result } = await api.post(
        "/education/purchase",
        {
          productCode: data.productCode,
          variationCode: data.variationCode,
          phoneNumber: data.phoneNumber,
          ...(data.quantity && data.quantity > 1 ? { quantity: data.quantity } : {}),
          pin: data.pin,
        },
        { headers: { "idempotency-key": generateIdempotencyKey() } }
      );
      return result;
    },
    onSuccess: (result) => {
      const status = (result as { data?: { status?: string; transaction?: { id?: string; internalReference?: string; failureReason?: string | null; metadata?: Record<string, unknown> } } })?.data?.status;
      const tx = (result as { data?: { transaction?: { id?: string; internalReference?: string; failureReason?: string | null; metadata?: Record<string, unknown> } } })?.data?.transaction;
      if (status === "success" || status === "existing") {
        const meta = (tx?.metadata ?? {}) as { cards?: Array<{ serial?: string | null; pin?: string | null }>; pin?: string; purchasedCode?: string };
        setSuccessData({
          reference: tx?.internalReference ?? "",
          cards: meta.cards,
          pin: meta.pin,
          purchasedCode: meta.purchasedCode,
        });
        setSuccess(true);
        setReceiptId(tx?.id ?? null);
        toast({ title: "Purchase successful!", description: "Your PIN(s) are ready below.", variant: "success" });
        setTimeout(() => { setSuccess(false); setSuccessData(null); setReceiptId(null); reset(); setSelectedProduct(""); setQuantityText("1"); }, 12000);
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

  function onSubmit(data: EducationForm) {
    purchaseMutation.mutate(data);
  }

  const selectedProductData = products?.find((p) => p.id === selectedProduct);
  const quantityValue = Math.max(1, Number(quantityText) || 1);
  const planPriceKobo = Number(selectedProductData?.sellingPrice ?? 0) * quantityValue;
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
        <h2 className="mt-6 text-2xl font-bold tracking-tight">Purchase Successful!</h2>
        <p className="mt-2 text-muted-foreground">Keep these PIN(s) safe — they are shown once per purchase.</p>
        {receiptId && (
          <Button asChild className="mt-6">
            <Link href={`/transactions/${receiptId}`}>View receipt</Link>
          </Button>
        )}
        {successData && (
          <Card className="mt-6 w-full max-w-md">
            <CardContent className="p-5 space-y-3">
              {(successData.cards?.length ?? 0) > 0 ? (
                successData.cards!.map((c, i) => (
                  <div key={i} className="rounded-lg border p-3 text-left">
                    {c.serial && <p className="text-xs text-muted-foreground">Serial: <span className="font-mono">{c.serial}</span></p>}
                    <p className="text-xs uppercase tracking-wide text-muted-foreground mt-1">PIN</p>
                    <p className="font-mono text-lg font-bold">{c.pin}</p>
                  </div>
                ))
              ) : successData.pin ? (
                <div className="rounded-lg border p-3 text-left">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">PIN</p>
                  <p className="font-mono text-lg font-bold">{successData.pin}</p>
                </div>
              ) : successData.purchasedCode ? (
                <p className="font-mono text-sm">{successData.purchasedCode}</p>
              ) : null}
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
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/10 text-violet-600 dark:text-violet-400">
          <GraduationCap className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Education</h1>
          <p className="text-sm text-muted-foreground">WAEC result checker PINs and more</p>
        </div>
      </div>

      <PinRequiredNotice />

      <Card className="border-border/70 shadow-md shadow-black/[0.03]">
        <CardContent className="p-7">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label>Product</Label>
              <Select
                value={selectedProduct}
                onValueChange={(val) => {
                  setSelectedProduct(val);
                  const product = products?.find((p) => p.id === val);
                  if (product) {
                    setValue("productCode", product.productCode);
                    setValue("variationCode", product.variationCode);
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder={productsLoading ? "Loading..." : "Select product"} />
                </SelectTrigger>
                <SelectContent>
                  {products?.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} — {formatNaira(p.sellingPrice)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.productCode && <p className="text-sm text-destructive">{errors.productCode.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="phoneNumber">Phone Number</Label>
              <Input
                id="phoneNumber"
                placeholder="e.g. 08012345678"
                {...register("phoneNumber")}
              />
              {errors.phoneNumber && <p className="text-sm text-destructive">{errors.phoneNumber.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="quantity">Quantity</Label>
              <Input
                id="quantity"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="1"
                value={quantityText}
                onChange={(e) => {
                  const next = sanitizeNumericInput(e.target.value, { decimals: false });
                  setQuantityText(next);
                  setValue("quantity", next === "" ? undefined : Number(next), { shouldValidate: true });
                }}
              />
              {errors.quantity && <p className="text-sm text-destructive">{errors.quantity.message}</p>}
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

            <Button type="submit" className="w-full" size="lg" disabled={purchaseMutation.isPending || !selectedProduct || insufficientBalance}>
              {purchaseMutation.isPending ? (
                <>
                  <Loader2 className="animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <KeyRound className="h-4 w-4" />
                  Buy PIN
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
