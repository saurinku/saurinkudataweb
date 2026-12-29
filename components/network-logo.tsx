import * as React from "react";

/** Brand colours for each Nigerian network. */
export const NETWORK_BRANDS: Record<string, { name: string; color: string; text: string }> = {
  MTN: { name: "MTN", color: "#FFCB05", text: "#000000" },
  AIRTEL: { name: "Airtel", color: "#E40000", text: "#FFFFFF" },
  GLO: { name: "Glo", color: "#00A651", text: "#FFFFFF" },
  "9MOBILE": { name: "9mobile", color: "#006F51", text: "#FFFFFF" },
};

export function networkBrand(code?: string | null) {
  return NETWORK_BRANDS[String(code ?? "").toUpperCase()] ?? null;
}

/** Small brand mark for a network code. Falls back to a neutral badge. */
export function NetworkLogo({ code, className }: { code?: string | null; className?: string }) {
  const key = String(code ?? "").toUpperCase();
  const brand = networkBrand(key);
  if (key === "MTN") {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <rect width="40" height="40" rx="10" fill="#FFCB05" />
        <text x="20" y="25" textAnchor="middle" fontSize="12" fontWeight="800" fill="#000000" fontFamily="Arial, sans-serif">MTN</text>
      </svg>
    );
  }
  if (key === "AIRTEL") {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <rect width="40" height="40" rx="10" fill="#E40000" />
        <text x="20" y="25" textAnchor="middle" fontSize="9" fontWeight="800" fill="#FFFFFF" fontFamily="Arial, sans-serif">airtel</text>
      </svg>
    );
  }
  if (key === "GLO") {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <rect width="40" height="40" rx="10" fill="#00A651" />
        <text x="20" y="25" textAnchor="middle" fontSize="11" fontWeight="800" fill="#FFFFFF" fontFamily="Arial, sans-serif">glo</text>
      </svg>
    );
  }
  if (key === "9MOBILE") {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <rect width="40" height="40" rx="10" fill="#006F51" />
        <text x="20" y="24" textAnchor="middle" fontSize="8" fontWeight="800" fill="#FFFFFF" fontFamily="Arial, sans-serif">9mobile</text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <rect width="40" height="40" rx="10" fill={brand?.color ?? "#64748B"} />
      <text x="20" y="25" textAnchor="middle" fontSize="14" fontWeight="800" fill={brand?.text ?? "#FFFFFF"} fontFamily="Arial, sans-serif">
        {(brand?.name ?? key ?? "?").slice(0, 1)}
      </text>
    </svg>
  );
}
