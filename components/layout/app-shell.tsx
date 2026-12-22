"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Smartphone,
  Wifi,
  Tv,
  Zap,
  GraduationCap,
  Car,
  ArrowRightLeft,
  Wallet,
  User,
  Users,
  Bell,
  Shield,
  LogOut,
  Menu,
  X,
  Network,
  Package,
  BarChart3,
  RefreshCcw,
  Gift,
  Megaphone,
  LifeBuoy,
  Ticket,
  SlidersHorizontal,
  Zap as Bolt,
  Globe,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { AnnouncementBanner } from "@/components/layout/announcement-banner";
import { userRoles } from "@/lib/roles";
import { useServiceVisibility } from "@/lib/pricing";

const navItems: Array<{
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  service?: string;
}> = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/airtime", label: "Buy Airtime", icon: Smartphone, service: "AIRTIME" },
  { href: "/data", label: "Buy Data", icon: Wifi, service: "DATA" },
  { href: "/cable", label: "Cable TV", icon: Tv, service: "CABLE" },
  { href: "/electricity", label: "Electricity", icon: Zap, service: "ELECTRICITY" },
  { href: "/education", label: "Education (WAEC)", icon: GraduationCap, service: "EDUCATION" },
  { href: "/insurance", label: "Insurance", icon: Car, service: "INSURANCE" },
];

const secondaryItems = [
  { href: "/transactions", label: "Transactions", icon: ArrowRightLeft },
  { href: "/beneficiaries", label: "Beneficiaries", icon: Users },
  { href: "/wallet", label: "Wallet", icon: Wallet },
  { href: "/kyc", label: "KYC", icon: Shield },
  { href: "/referrals", label: "Referrals", icon: Gift },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/support", label: "Support", icon: LifeBuoy },
  { href: "/profile", label: "Profile", icon: User },
];

const ROUTE_TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/airtime": "Buy Airtime",
  "/data": "Buy Data",
  "/cable": "Cable TV",
  "/electricity": "Electricity",
  "/education": "Education PINs",
  "/insurance": "Insurance",
  "/transactions": "Transactions",
  "/beneficiaries": "Beneficiaries",
  "/wallet": "Wallet",
  "/kyc": "KYC",
  "/referrals": "Referrals",
  "/notifications": "Notifications",
  "/support": "Support",
  "/profile": "Profile",
  "/admin": "Admin Dashboard",
  "/admin/users": "Manage Users",
  "/admin/transactions": "All Transactions",
  "/admin/providers": "Providers",
  "/admin/products": "Products & Pricing",
  "/admin/reports": "Reports",
  "/admin/reconciliation": "Reconciliation",
  "/admin/referrals": "Referral Programme",
  "/admin/funding-fee": "Funding Fee",
  "/admin/funding-methods": "Funding Methods",
  "/admin/landing": "Landing Page",
  "/admin/coupons": "Coupons",
  "/admin/announcements": "Announcements",
  "/admin/support": "Support Tickets",
};

function pageTitle(pathname: string): string {
  if (ROUTE_TITLES[pathname]) return ROUTE_TITLES[pathname];
  if (/^\/transactions\/[^/]+$/.test(pathname)) return "Transaction Receipt";
  const parent = Object.keys(ROUTE_TITLES)
    .filter((path) => pathname.startsWith(`${path}/`))
    .sort((a, b) => b.length - a.length)[0];
  return parent ? ROUTE_TITLES[parent] : "Dashboard";
}

/** True on screens wide enough to show the sidebar next to the content. */
function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(true);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return isDesktop;
}

const adminItems = [
  { href: "/admin", label: "Admin Dashboard", icon: Shield },
  { href: "/admin/users", label: "Manage Users", icon: User },
  { href: "/admin/transactions", label: "All Transactions", icon: ArrowRightLeft },
  { href: "/admin/providers", label: "Providers", icon: Network },
  { href: "/admin/products", label: "Products & Pricing", icon: Package },
  { href: "/admin/reports", label: "Reports", icon: BarChart3 },
  { href: "/admin/reconciliation", label: "Reconciliation", icon: RefreshCcw },
  { href: "/admin/referrals", label: "Referral Programme", icon: Gift },
  { href: "/admin/funding-fee", label: "Funding Fee", icon: Wallet },
  { href: "/admin/funding-methods", label: "Funding Methods", icon: SlidersHorizontal },
  { href: "/admin/landing", label: "Landing Page", icon: Globe },
  { href: "/admin/coupons", label: "Coupons", icon: Ticket },
  { href: "/admin/announcements", label: "Announcements", icon: Megaphone },
  { href: "/admin/support", label: "Support Tickets", icon: LifeBuoy },
];

// Money pages a finance user may open. Nothing here changes a user or a price.
const financeItems = [
  { href: "/admin/transactions", label: "All Transactions", icon: ArrowRightLeft },
  { href: "/admin/reports", label: "Reports", icon: BarChart3 },
  { href: "/admin/reconciliation", label: "Reconciliation", icon: RefreshCcw },
  { href: "/admin/referrals", label: "Referral Commissions", icon: Gift },
  { href: "/admin/coupons", label: "Coupons", icon: Ticket },
];

function NavItem({
  item,
  pathname,
  onNavigate,
  badge,
}: {
  item: { href: string; label: string; icon: React.ComponentType<{ className?: string }> };
  pathname: string;
  onNavigate: () => void;
  badge?: number;
}) {
  const Icon = item.icon;
  const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={cn(
        "group flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
        isActive
          ? "bg-brand-gradient text-white shadow-md shadow-emerald-600/25"
          : "text-slate-400 hover:bg-white/5 hover:text-slate-100"
      )}
    >
      <Icon className={cn("h-4 w-4 transition-transform group-hover:scale-110", isActive && "text-white")} />
      <span className="flex-1">{item.label}</span>
      {badge !== undefined && badge > 0 && (
        <span
          className={cn(
            "flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-semibold",
            isActive ? "bg-white/20 text-white" : "bg-emerald-500 text-white"
          )}
        >
          {badge > 99 ? "99+" : badge}
        </span>
      )}
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const isDesktop = useIsDesktop();
  const sidebarHidden = !isDesktop && !sidebarOpen;

  useEffect(() => {
    document.title = `${pageTitle(pathname)} | SaurinkuData`;
  }, [pathname]);

  const { data: unreadData } = useQuery({
    queryKey: ["notifications", "unread"],
    queryFn: async () => {
      const { data } = await api.get("/notifications", { params: { limit: 1 } });
      return data.meta?.unread ?? 0;
    },
    refetchInterval: 60_000,
  });
  const unreadCount = (unreadData ?? 0) as number;

  const serviceVisibility = useServiceVisibility();
  const visibleNavItems = navItems.filter(
    (item) => !item.service || serviceVisibility[item.service] !== false
  );

  const roles = userRoles(user);
  const isAdmin = roles.includes("ADMIN") || roles.includes("SUPER_ADMIN");
  // Support staff run the ticket desk but see no other admin tools.
  const isSupportStaff = roles.includes("SUPPORT");
  const isFinance = roles.includes("FINANCE");
  const canOpenTicketDesk = isAdmin || isSupportStaff;
  // People who manage the support desk do not get the customer Support page.
  const secondaryNavItems = canOpenTicketDesk
    ? secondaryItems.filter((item) => item.href !== "/support")
    : secondaryItems;

  const { data: openTicketsData } = useQuery({
    queryKey: ["admin", "support", "open-count"],
    queryFn: async () => {
      const { data } = await api.get("/admin/support/tickets/stats");
      return data.data?.open ?? 0;
    },
    enabled: canOpenTicketDesk,
    refetchInterval: 30_000,
  });
  const openTickets = (openTicketsData ?? 0) as number;

  return (
    <div className="flex h-screen bg-background">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        inert={sidebarHidden ? true : undefined}
        aria-hidden={sidebarHidden ? true : undefined}
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-border/60 bg-[#0a100e] transition-transform duration-300 lg:static lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-full flex-col">
          {/* Logo */}
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/5 px-6">
            <Link href="/dashboard" className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-gradient shadow-lg shadow-emerald-500/25">
                <Bolt className="h-4 w-4 text-white" />
              </span>
              <span className="text-lg font-bold tracking-tight text-white">
                Saurinku<span className="gradient-text">Data</span>
              </span>
            </Link>
            <Button variant="ghost" size="icon" aria-label="Close menu" className="text-slate-400 hover:bg-white/5 hover:text-white lg:hidden" onClick={() => setSidebarOpen(false)}>
              <X className="h-5 w-5" />
            </Button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 space-y-1 overflow-y-auto px-4 py-5">
            {visibleNavItems.map((item) => (
              <NavItem
                key={item.href}
                item={item}
                pathname={pathname}
                onNavigate={() => setSidebarOpen(false)}
              />
            ))}

            <p className="px-3 pb-1 pt-5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              Activity
            </p>
            {secondaryNavItems.map((item) => (
              <NavItem
                key={item.href}
                item={item}
                pathname={pathname}
                onNavigate={() => setSidebarOpen(false)}
                badge={item.href === "/notifications" ? unreadCount : undefined}
              />
            ))}

            {isSupportStaff && !isAdmin && (
              <>
                <p className="px-3 pb-1 pt-5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  Support staff
                </p>
                <NavItem
                  item={{ href: "/admin/support", label: "Support Tickets", icon: LifeBuoy }}
                  pathname={pathname}
                  onNavigate={() => setSidebarOpen(false)}
                  badge={openTickets}
                />
              </>
            )}

            {isFinance && !isAdmin && (
              <>
                <p className="px-3 pb-1 pt-5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  Finance
                </p>
                {financeItems.map((item) => (
                  <NavItem
                    key={item.href}
                    item={item}
                    pathname={pathname}
                    onNavigate={() => setSidebarOpen(false)}
                  />
                ))}
              </>
            )}

            {isAdmin && (
              <>
                <p className="px-3 pb-1 pt-5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  Admin
                </p>
                {adminItems.map((item) => (
                  <NavItem
                    key={item.href}
                    item={item}
                    pathname={pathname}
                    onNavigate={() => setSidebarOpen(false)}
                    badge={item.href === "/admin/support" ? openTickets : undefined}
                  />
                ))}
              </>
            )}
          </nav>

          {/* User section */}
          <div className="shrink-0 border-t border-white/5 p-4">
            <div className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-3">
              <Avatar className="h-9 w-9 ring-2 ring-emerald-500/25">
                <AvatarFallback className="bg-brand-gradient text-xs font-bold text-white">
                  {user?.firstName?.[0]}
                  {user?.lastName?.[0]}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">
                  {user?.firstName} {user?.lastName}
                </p>
                <p className="truncate text-xs text-slate-500">{user?.email}</p>
              </div>
            </div>
            <Button
              variant="ghost"
              className="mt-2 h-11 w-full justify-start gap-2 px-3 text-slate-400 hover:bg-white/5 hover:text-rose-300"
              onClick={logout}
            >
              <LogOut className="h-4 w-4" />
              Logout
            </Button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex h-16 shrink-0 items-center gap-4 border-b border-border/60 glass px-6">
          <Button variant="ghost" size="icon" aria-label="Open menu" className="lg:hidden" onClick={() => setSidebarOpen(true)}>
            <Menu className="h-5 w-5" />
          </Button>
          <div className="flex-1" />
          <span className="text-sm text-muted-foreground">
            Welcome back, <span className="font-semibold text-foreground">{user?.firstName}</span>
          </span>
          <Separator orientation="vertical" className="hidden h-6 sm:block" />
          <Avatar className="hidden h-8 w-8 ring-2 ring-emerald-500/25 sm:flex">
            <AvatarFallback className="bg-brand-gradient text-xs font-bold text-white">
              {user?.firstName?.[0]}
              {user?.lastName?.[0]}
            </AvatarFallback>
          </Avatar>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-6 lg:p-8">
          <AnnouncementBanner />
          {children}
        </main>
      </div>
    </div>
  );
}
