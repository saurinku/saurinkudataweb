"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

/** Services priced by the platform policy (insurance has its own DB options). */
export type PricedService = "AIRTIME" | "DATA" | "CABLE" | "ELECTRICITY" | "EDUCATION";

/** Every service a customer can buy, including insurance. */
export type ServiceKey = PricedService | "INSURANCE";

export interface ServicePricingRule {
  /** Percentage added on top of cost; negative is a discount (-2 = 2% off). */
  markupPercent: number;
  /** Flat fee added to the price, in kobo; negative is a rebate. */
  feeKobo: number;
  /** Rounding step in kobo (100 = whole naira). */
  roundUpKobo: number;
}

interface PricingNotices {
  fees: Record<string, number>;
  rules: Record<string, ServicePricingRule>;
  /** Per-network airtime provider discount in percent (2 = 2% off face value). */
  airtimeDiscounts?: Record<string, number>;
  /** false when an admin has hidden that service; missing means shown. */
  services?: Record<string, boolean>;
}

/**
 * Effective customer pricing for every service, as published by the API.
 *
 * The pages that take a free-form amount (airtime, electricity) use it to tell
 * the customer what the wallet will actually be charged.
 */
function usePricingNotices() {
  const { data } = useQuery({
    queryKey: ["pricing", "fees"],
    queryFn: async () => {
      const { data } = await api.get("/pricing/fees");
      return data.data as PricingNotices;
    },
    // Always re-read on mount: this feeds a money figure the customer is about
    // to be charged, so it must not lag a pricing change.
    staleTime: 0,
  });
  return data;
}

/**
 * Customer-facing total for a free-form amount, mirroring the API's rule: a
 * positive markup rounds up to the rounding step, a discount rounds down, and
 * the flat fee (or rebate, when negative) is added once.
 */
export function pricedTotal(amountKobo: number, rule: ServicePricingRule | null | undefined): number {
  if (!Number.isFinite(amountKobo) || amountKobo <= 0) return 0;
  if (!rule) return amountKobo;
  const step = Number.isFinite(rule.roundUpKobo) && rule.roundUpKobo > 0 ? rule.roundUpKobo : 100;
  const markup = Number.isFinite(rule.markupPercent) ? rule.markupPercent : 0;
  const fee = Number.isFinite(rule.feeKobo) ? rule.feeKobo : 0;
  const marked = amountKobo * (1 + markup / 100);
  const priced =
    markup > 0
      ? Math.max(Math.ceil(marked / step) * step, amountKobo + 1)
      : markup < 0
        ? Math.max(1, Math.floor(marked / step) * step)
        : amountKobo;
  return Math.max(0, priced + fee);
}

/**
 * Provider cost of a face-value airtime amount, in kobo. With a 2% provider
 * discount, ₦100 airtime costs ₦98. A zero discount keeps the face value.
 */
export function airtimeProviderCost(faceValueKobo: number, discountPercent: number): number {
  if (!Number.isFinite(faceValueKobo) || faceValueKobo <= 0) return 0;
  if (!Number.isFinite(discountPercent) || discountPercent <= 0) return faceValueKobo;
  return Math.max(1, Math.round(faceValueKobo * (1 - discountPercent / 100)));
}

/** Which services customers can see. Missing key = shown. */
export function useServiceVisibility(): Record<string, boolean> {
  const data = usePricingNotices();
  return data?.services ?? {};
}

/** True when customers can see the service, including while it is loading. */
export function useServiceVisible(service: ServiceKey): boolean {
  const visible = useServiceVisibility();
  return visible[service] !== false;
}

/** Pricing rule for a service, or null while it is loading/unknown. */
export function useServiceRule(service: PricedService): ServicePricingRule | null {
  const data = usePricingNotices();
  return data?.rules?.[service] ?? null;
}

/** Provider airtime discount percent per network (missing network = 0). */
export function useAirtimeDiscounts(): Record<string, number> {
  const data = usePricingNotices();
  return data?.airtimeDiscounts ?? {};
}

/** Flat platform service fee for a service, in kobo; 0 when none is charged. */
export function useServiceFee(service: PricedService): number {
  const fee = useServiceRule(service)?.feeKobo ?? 0;
  return Number.isFinite(fee) && fee > 0 ? fee : 0;
}
