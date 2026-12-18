"use client";

import { useAuth } from "@/providers/auth-provider";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { LifeBuoy, Shield } from "lucide-react";
import { userRoles } from "@/lib/roles";

// Pages a finance user may open: money in, money out. Nothing that changes
// people, prices or providers.
const FINANCE_PATHS = [
  "/admin/transactions",
  "/admin/reports",
  "/admin/reconciliation",
  "/admin/referrals",
  "/admin/coupons",
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const roles = userRoles(user);
  const isAdmin = roles.includes("ADMIN") || roles.includes("SUPER_ADMIN");
  const isFinance = roles.includes("FINANCE");
  // Support staff may only open the ticket desk, which the API allows for them.
  const isSupportStaff = roles.includes("SUPPORT");
  const onFinancePage = FINANCE_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );

  const allowed =
    isAdmin || (isFinance && onFinancePage) || (isSupportStaff && pathname.startsWith("/admin/support"));

  useEffect(() => {
    if (isLoading || !user) return;
    if (allowed) return;
    if (isSupportStaff) {
      router.replace("/admin/support");
    } else if (isFinance) {
      router.replace("/admin/transactions");
    } else {
      router.push("/dashboard");
    }
  }, [user, isLoading, allowed, isSupportStaff, isFinance, router]);

  if (isLoading || (user && !allowed)) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">
        {isAdmin ? <Shield className="h-4 w-4" /> : <LifeBuoy className="h-4 w-4" />}
        {isAdmin
          ? "Admin Mode — You have elevated privileges"
          : isFinance
            ? "Finance mode — money pages only. You cannot change people, prices or providers."
            : "Support staff mode — tickets and support settings only"}
      </div>
      {children}
    </div>
  );
}
