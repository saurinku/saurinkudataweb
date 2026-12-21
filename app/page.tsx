import Link from "next/link";
import type { Metadata } from "next";
import { LandingTracker } from "@/components/landing/tracker";
import { TrackedLink } from "@/components/landing/tracked-link";
import { PwaInstallBanner } from "@/components/pwa-install";
import {
  Smartphone,
  Wifi,
  Zap,
  Tv,
  Shield,
  ArrowRight,
  Wallet,
  Gift,
  Users,
  Zap as Bolt,
  Clock,
  BadgeCheck,
  BellRing,
  History,
  Landmark,
  ChevronRight,
  Star,
  GraduationCap,
  Ticket,
  Headphones,
  Download,
  Mail,
  MessageCircle,
  MapPin,
} from "lucide-react";

async function getLandingSettings() {
  try {
    const base = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000/api/v1";
    const res = await fetch(`${base}/settings/landing`, { cache: "no-store" });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.data ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getLandingSettings();
  const title = settings?.seoTitle || "SaurinkuData - Airtime, Data, Cable TV & Electricity in One Wallet";
  const description =
    settings?.seoDescription ||
    "Buy airtime, data bundles, subscribe to cable TV and pay electricity bills instantly, all from one secure wallet.";
  const images = settings?.seoImage ? [settings.seoImage] : [];
  return {
    title,
    description,
    openGraph: { title, description, images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

const services = [
  {
    icon: Smartphone,
    title: "Airtime Top-Up",
    description:
      "Instant airtime for MTN, Airtel, Glo & 9mobile any amount, any network, delivered in seconds.",
    accent: "sky",
  },
  {
    icon: Wifi,
    title: "Data Bundles",
    description:
      "Cheap data plans for all networks with volumes from 100MB to 100GB and validity that suits you.",
    accent: "violet",
  },
  {
    icon: Tv,
    title: "Cable TV",
    description:
      "DStv, GOtv & Startimes subscriptions with smartcard verification before you ever pay.",
    accent: "rose",
  },
  {
    icon: Zap,
    title: "Electricity",
    description:
      "Prepaid & postpaid bills for all Discos get your meter token instantly after payment.",
    accent: "amber",
  },
  {
    icon: Wallet,
    title: "Wallet & Ledger",
    description:
      "Fund once, pay for anything. Track every kobo with a transparent double-entry ledger.",
    accent: "emerald",
  },
  {
    icon: Gift,
    title: "Referral Rewards",
    description:
      "Earn real cash bonuses when friends join with your code and make their first purchase.",
    accent: "cyan",
  },
  {
    icon: GraduationCap,
    title: "Education PINs",
    description:
      "Buy WAEC and other exam result checker PINs instantly, ready to use right away.",
    accent: "violet",
  },
  {
    icon: Ticket,
    title: "Coupons & Promos",
    description:
      "Redeem coupon codes for instant wallet credit during promos and events.",
    accent: "amber",
  },
  {
    icon: Headphones,
    title: "Support",
    description:
      "Raise tickets and get help from our support team whenever you need it.",
    accent: "sky",
  },
];

const accentStyles: Record<string, { chip: string; ring: string; glow: string }> = {
  sky: {
    chip: "bg-sky-500/10 text-sky-300",
    ring: "group-hover:border-sky-400/40",
    glow: "group-hover:shadow-[0_20px_50px_-20px_rgba(14,165,233,0.45)]",
  },
  violet: {
    chip: "bg-violet-500/10 text-violet-300",
    ring: "group-hover:border-violet-400/40",
    glow: "group-hover:shadow-[0_20px_50px_-20px_rgba(139,92,246,0.45)]",
  },
  rose: {
    chip: "bg-rose-500/10 text-rose-300",
    ring: "group-hover:border-rose-400/40",
    glow: "group-hover:shadow-[0_20px_50px_-20px_rgba(244,63,94,0.45)]",
  },
  amber: {
    chip: "bg-amber-500/10 text-amber-300",
    ring: "group-hover:border-amber-400/40",
    glow: "group-hover:shadow-[0_20px_50px_-20px_rgba(245,158,11,0.45)]",
  },
  emerald: {
    chip: "bg-emerald-500/10 text-emerald-300",
    ring: "group-hover:border-emerald-400/40",
    glow: "group-hover:shadow-[0_20px_50px_-20px_rgba(16,185,129,0.45)]",
  },
  cyan: {
    chip: "bg-cyan-500/10 text-cyan-300",
    ring: "group-hover:border-cyan-400/40",
    glow: "group-hover:shadow-[0_20px_50px_-20px_rgba(34,211,238,0.45)]",
  },
};

const steps = [
  {
    icon: Users,
    step: "01",
    title: "Create your account",
    description: "Sign up free in under a minute with just your name, email and phone number.",
  },
  {
    icon: Wallet,
    step: "02",
    title: "Fund your wallet",
    description: "Add money securely via Paystack your ledger balance updates instantly.",
  },
  {
    icon: Bolt,
    step: "03",
    title: "Transact instantly",
    description: "Buy airtime, data, cable or electricity protected by your 4-digit transaction PIN.",
  },
];

const whyItems = [
  { icon: BadgeCheck, title: "Bank-grade security", text: "Encrypted sessions, transaction PIN and full audit trail on every kobo." },
  { icon: Clock, title: "24/7 instant delivery", text: "Automated fulfilment means your purchases land in seconds, day or night." },
  { icon: History, title: "Transparent history", text: "Filterable transaction history with statuses and searchable records." },
  { icon: BellRing, title: "Real-time alerts", text: "In-app notifications for every purchase, refund and referral bonus." },
];

const logos = ["MTN", "Airtel", "Glo", "9mobile", "DStv", "GOtv", "Startimes", "EKEDC", "Ikeja Electric"];

export default async function HomePage() {
  const settings = await getLandingSettings();
  return (
         <div className="relative flex min-h-screen flex-col overflow-x-clip bg-[#060a09] text-slate-100">
      <LandingTracker />
      <PwaInstallBanner />
      {/* Ambient background */}
      <div className="pointer-events-none fixed inset-0 bg-mesh-dark" />
      <div className="pointer-events-none fixed inset-0 bg-grid-faint" />

      {/* Header */}
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/5 glass-dark">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 sm:gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-gradient shadow-lg shadow-emerald-500/30">
              <Bolt className="h-4 w-4 text-white" />
            </span>
            <span className="text-base font-bold tracking-tight sm:text-lg">
              Saurinku<span className="gradient-text">Data</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-300 md:flex">
            <a href="#services" className="transition-colors hover:text-white">Services</a>
            <a href="#how" className="transition-colors hover:text-white">How it works</a>
            <a href="#why" className="transition-colors hover:text-white">Why us</a>
            <a href="#faq" className="transition-colors hover:text-white">FAQ</a>
            <a href="#contact" className="transition-colors hover:text-white">Contact</a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/login"
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-semibold text-slate-200 transition-colors hover:border-white/20 hover:bg-white/10 sm:px-4"
            >
              Login
            </Link>
            <Link
              href="/register"
              className="rounded-xl bg-brand-gradient px-3 py-2 text-sm font-semibold text-white shadow-lg shadow-emerald-600/30 transition-transform hover:scale-[1.03] active:scale-[0.98] sm:px-4"
            >
              <span className="sm:hidden">Sign up</span>
              <span className="hidden sm:inline">Get Started</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative px-6 pb-20 pt-36 sm:pt-40">
        <div className="mx-auto max-w-7xl">
          <div className="grid items-center gap-16 lg:grid-cols-2">
            <div>
              <div className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/5 px-4 py-1.5 text-sm text-emerald-300">
                <Shield className="h-4 w-4" />
                Secure & instant payments
              </div>

              {settings?.announcementText ? (
                <div className="animate-fade-up mb-4 rounded-xl border border-emerald-400/20 bg-emerald-400/5 px-4 py-2 text-sm text-emerald-300">
                  {settings.announcementText}
                </div>
              ) : null}

              <h1 className="animate-fade-up-1 mt-6 text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-6xl">
                {settings?.heroTitle ? (
                  settings.heroTitle
                ) : (
                  <>
                    Airtime, data & bills
                    <span className="gradient-text"> sorted in seconds.</span>
                  </>
                )}
              </h1>

              <p className="animate-fade-up-2 mt-6 max-w-xl text-lg leading-relaxed text-slate-400">
                {settings?.heroSubtitle ||
                  "One wallet for everything: top up any network, stream on, keep the lights on and earn while you share all from a single, secure platform built for Nigerians."}
              </p>

              <div className="animate-fade-up-3 mt-10 flex flex-col gap-4 sm:flex-row">
                <Link
                  href="/register"
                  className="group inline-flex items-center justify-center gap-2 rounded-xl bg-brand-gradient px-7 py-3.5 text-base font-semibold text-white shadow-xl shadow-emerald-600/30 transition-all hover:shadow-emerald-500/40"
                >
                  Create free account
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
                <a
                  href="#services"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-7 py-3.5 text-base font-semibold text-slate-200 backdrop-blur transition-colors hover:border-white/20 hover:bg-white/10"
                >
                  Explore services
                </a>
              </div>

              <p className="animate-fade-up-4 mt-5 text-sm text-slate-400">
                Already have an account?{" "}
                <Link href="/login" className="font-semibold text-emerald-300 transition-colors hover:text-emerald-200">
                  Sign in
                </Link>
              </p>

              <div className="animate-fade-up-4 mt-10 flex items-center gap-6 text-sm text-slate-500">
                <div className="flex items-center gap-1.5">
                  <div className="flex -space-x-2">
                    {["AO", "BK", "CN"].map((initials) => (
                      <span
                        key={initials}
                        className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#060a09] bg-gradient-to-br from-emerald-500 to-teal-600 text-[10px] font-bold text-white"
                      >
                        {initials}
                      </span>
                    ))}
                  </div>
                  <span>Trusted by thousands</span>
                </div>
                <div className="flex items-center gap-1">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>
              </div>
            </div>

            {/* Hero visual phone mockup */}
            <div className="relative mx-auto w-full max-w-md lg:max-w-none">
              <div className="animate-float-slow relative mx-auto w-[280px] sm:w-[320px]">
                {/* Glow */}
                <div className="absolute -inset-8 rounded-[3rem] bg-emerald-500/20 blur-3xl animate-pulse-glow" />

                <div className="ring-glow relative rounded-[2.5rem] border border-white/10 bg-[#0b1210] p-3 shadow-2xl">
                  <div className="overflow-hidden rounded-[2rem] bg-[#0d1512]">
                    {/* Phone notch bar */}
                    <div className="flex items-center justify-between px-6 pt-4 text-[10px] text-slate-500">
                      <span>9:41</span>
                      <span className="h-5 w-20 rounded-full bg-black/60" />
                      <span>100%</span>
                    </div>

                    {/* App screen */}
                    <div className="space-y-4 p-5">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-slate-500">Wallet balance</p>
                          <p className="text-2xl font-bold text-white">₦84,250.00</p>
                        </div>
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-gradient">
                          <Bolt className="h-4 w-4 text-white" />
                        </span>
                      </div>

                      <div className="grid grid-cols-4 gap-2">
                        {[
                          { icon: Smartphone, label: "Airtime", c: "text-sky-300 bg-sky-400/10" },
                          { icon: Wifi, label: "Data", c: "text-violet-300 bg-violet-400/10" },
                          { icon: Tv, label: "Cable", c: "text-rose-300 bg-rose-400/10" },
                          { icon: Zap, label: "Power", c: "text-amber-300 bg-amber-400/10" },
                        ].map(({ icon: Icon, label, c }) => (
                          <div key={label} className="flex flex-col items-center gap-1.5">
                            <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${c}`}>
                              <Icon className="h-5 w-5" />
                            </span>
                            <span className="text-[9px] text-slate-400">{label}</span>
                          </div>
                        ))}
                      </div>

                      <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-400/10 text-emerald-300">
                              <ArrowRight className="h-3.5 w-3.5 rotate-45" />
                            </span>
                            <div>
                              <p className="text-xs font-medium text-slate-200">Data · MTN 5GB</p>
                              <p className="text-[10px] text-slate-500">+234 803 ••• ••10</p>
                            </div>
                          </div>
                          <span className="rounded-full bg-emerald-400/10 px-2 py-0.5 text-[9px] font-semibold text-emerald-300">
                            SUCCESS
                          </span>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-400/10 text-amber-300">
                              <Zap className="h-3.5 w-3.5" />
                            </span>
                            <div>
                              <p className="text-xs font-medium text-slate-200">Electricity · EKEDC</p>
                              <p className="text-[10px] text-slate-500">Token delivered</p>
                            </div>
                          </div>
                          <span className="text-xs font-semibold text-white">-₦2,000</span>
                        </div>
                      </div>

                      <div className="rounded-2xl bg-brand-gradient p-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-[10px] text-emerald-50/80">Referral bonus earned</p>
                            <p className="text-sm font-bold text-white">+₦500.00</p>
                          </div>
                          <Gift className="h-5 w-5 text-emerald-100" />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Floating cards */}
              <div className="animate-float-slow absolute -left-2 top-16 hidden rounded-2xl border border-white/10 bg-[#0b1210]/90 p-3.5 shadow-xl backdrop-blur sm:block lg:-left-6" style={{ animationDelay: "-3s" }}>
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-300">
                    <BadgeCheck className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-white">Purchase delivered</p>
                    <p className="text-[10px] text-slate-500">2.4 seconds ago</p>
                  </div>
                </div>
              </div>

              <div className="animate-float-slow absolute -right-2 bottom-20 hidden rounded-2xl border border-white/10 bg-[#0b1210]/90 p-3.5 shadow-xl backdrop-blur sm:block lg:-right-6" style={{ animationDelay: "-5s" }}>
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-400/10 text-violet-300">
                    <Landmark className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-white">Ledger updated</p>
                    <p className="text-[10px] text-slate-500">Every kobo tracked</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Network marquee */}
      <section className="relative border-y border-white/5 bg-white/[0.02] py-6">
        <div className="overflow-hidden" style={{ maskImage: "linear-gradient(to right, transparent, black 15%, black 85%, transparent)" }}>
          <div className="marquee-track gap-14">
            {[...logos, ...logos].map((name, i) => (
              <span key={`${name}-${i}`} className="whitespace-nowrap text-lg font-bold tracking-wide text-slate-600 transition-colors hover:text-slate-400">
                {name}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Services */}
      <section id="services" className="relative scroll-mt-20 px-6 py-24">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-sm font-semibold uppercase tracking-widest text-emerald-400">Our services</span>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Everything you pay for, <span className="gradient-text">one platform</span>
            </h2>
            <p className="mt-4 text-slate-400">
              {settings?.servicesIntro ||
                "From daily essentials to utility bills SaurinkuData covers the full range of payments Nigerians make every single day."}
            </p>
          </div>

          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => {
              const Icon = service.icon;
              const a = accentStyles[service.accent];
              return (
                <div
                  key={service.title}
                  className={`group lift relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-7 backdrop-blur ${a.ring} ${a.glow}`}
                >
                  <div className={`mb-5 flex h-12 w-12 items-center justify-center rounded-xl ${a.chip} transition-transform group-hover:scale-110`}>
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="text-lg font-semibold text-white">{service.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{service.description}</p>
                  <Link
                    href="/register"
                    className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-emerald-300 opacity-0 transition-all group-hover:opacity-100"
                  >
                    Try it now <ChevronRight className="h-4 w-4" />
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="relative scroll-mt-20 border-y border-white/5 bg-white/[0.02] px-6 py-24">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-sm font-semibold uppercase tracking-widest text-emerald-400">How it works</span>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Up and running in <span className="gradient-text">3 steps</span>
            </h2>
          </div>

          <div className="relative mt-16 grid gap-10 md:grid-cols-3">
            {/* Connector line */}
            <div className="absolute left-0 right-0 top-7 hidden h-px bg-gradient-to-r from-transparent via-emerald-400/30 to-transparent md:block" />

            {steps.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="relative text-center md:text-left">
                  <div className="relative z-10 mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-gradient shadow-lg shadow-emerald-600/30 md:mx-0">
                    <Icon className="h-6 w-6 text-white" />
                  </div>
                  <span className="mt-6 block font-mono text-sm text-emerald-400/70">{item.step}</span>
                  <h3 className="mt-1 text-xl font-semibold text-white">{item.title}</h3>
                  <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-400 md:mx-0 mx-auto">{item.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Why us */}
      <section id="why" className="relative scroll-mt-20 px-6 py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-16 lg:grid-cols-2">
          <div>
            <span className="text-sm font-semibold uppercase tracking-widest text-emerald-400">Why SaurinkuData</span>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Built for speed, <span className="gradient-text">secured for peace of mind</span>
            </h2>
            <p className="mt-4 text-slate-400">
              We obsess over the details so your money moves safely from PIN-protected
              purchases to automated reconciliation on every transaction.
            </p>

            <div className="mt-10 grid gap-6 sm:grid-cols-2">
              {whyItems.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title}>
                    <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-400/20 bg-emerald-400/5 text-emerald-300">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="font-semibold text-white">{item.title}</h3>
                    <p className="mt-1 text-sm text-slate-400">{item.text}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Stats panel */}
          <div className="relative">
            <div className="absolute -inset-4 rounded-3xl bg-emerald-500/10 blur-2xl" />
            <div className="relative grid gap-4 sm:grid-cols-2">
              {[
                { value: "<5s", label: "Average delivery time" },
                { value: "99.9%", label: "Platform uptime" },
                { value: "₦0", label: "Sign-up fees, forever" },
                { value: "24/7", label: "Automated service" },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center backdrop-blur transition-colors hover:border-emerald-400/30"
                >
                  <p className="text-3xl font-extrabold gradient-text">{stat.value}</p>
                  <p className="mt-1 text-sm text-slate-400">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="relative scroll-mt-20 border-t border-white/5 bg-white/[0.02] px-6 py-24">
        <div className="mx-auto max-w-3xl">
          <div className="text-center">
            <span className="text-sm font-semibold uppercase tracking-widest text-emerald-400">FAQ</span>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Questions, <span className="gradient-text">answered</span>
            </h2>
            {settings?.faqIntro ? <p className="mt-4 text-slate-400">{settings.faqIntro}</p> : null}
          </div>

          <div className="mt-12 space-y-4">
            {[
              {
                q: "How fast are purchases delivered?",
                a: "Airtime and data are delivered almost instantly usually within 5 seconds. Cable and electricity depend on the provider but are typically confirmed within a minute. Failed purchases are auto-refunded to your wallet.",
              },
              {
                q: "Is my money safe on SaurinkuData?",
                a: "Yes. Every purchase is protected by a 4-digit transaction PIN, all sessions are tracked and revocable, and the platform runs a double-entry ledger so balances are always auditable.",
              },
              {
                q: "How does the referral programme work?",
                a: "Share your referral username with friends. When they register with it and make their first purchase, you both earn a cash bonus credited straight to your wallet no limits on how many people you refer.",
              },
              {
                q: "What happens if a transaction fails?",
                a: "Failed transactions are automatically detected by our reconciliation system and refunded to your wallet in full. You'll receive a notification the moment it's resolved.",
              },
            ].map((faq, i) => (
              <details
                key={i}
                className="group rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-5 backdrop-blur transition-colors open:border-emerald-400/30 open:bg-emerald-400/[0.04]"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between text-left font-semibold text-white [&::-webkit-details-marker]:hidden">
                  {faq.q}
                  <ChevronRight className="h-5 w-5 shrink-0 text-emerald-400 transition-transform group-open:rotate-90" />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-slate-400">{faq.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Mobile app download */}
      {settings?.showMobileAppSection ||
      settings?.mobileAppDownloadUrl ||
      settings?.androidDownloadUrl ||
      settings?.iosDownloadUrl ? (
        <section id="download" className="relative scroll-mt-20 px-6 py-24">
          <div className="mx-auto max-w-5xl">
            <div className="rounded-[2rem] border border-white/10 bg-white/[0.03] p-8 text-center backdrop-blur sm:p-12">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-gradient shadow-lg shadow-emerald-600/30">
                <Smartphone className="h-7 w-7 text-white" />
              </div>
              <h2 className="mt-6 text-3xl font-bold tracking-tight sm:text-4xl">
                Get the <span className="gradient-text">mobile app</span>
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-slate-400">
                Take SaurinkuData with you. Download the app for faster access to your wallet and services.
              </p>
              <div className="mt-8 flex flex-col justify-center gap-4 sm:flex-row">
                {settings.mobileAppDownloadUrl ? (
                  <a
                    href={settings.mobileAppDownloadUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-gradient px-7 py-3.5 text-base font-semibold text-white shadow-lg shadow-emerald-600/30 transition-transform hover:scale-[1.03]"
                  >
                    <Download className="h-4 w-4" />
                    Download app
                  </a>
                ) : null}
                {settings.androidDownloadUrl ? (
                  <a
                    href={settings.androidDownloadUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-7 py-3.5 text-base font-semibold text-slate-200 backdrop-blur transition-colors hover:border-white/20 hover:bg-white/10"
                  >
                    <Download className="h-4 w-4" />
                    Android
                  </a>
                ) : null}
                {settings.iosDownloadUrl ? (
                  <a
                    href={settings.iosDownloadUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-7 py-3.5 text-base font-semibold text-slate-200 backdrop-blur transition-colors hover:border-white/20 hover:bg-white/10"
                  >
                    <Download className="h-4 w-4" />
                    iPhone
                  </a>
                ) : null}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* CTA */}
      <section className="relative px-6 py-24">
        <div className="mx-auto max-w-5xl">
          <div className="noise relative overflow-hidden rounded-[2rem] border border-emerald-400/20 bg-brand-gradient px-8 py-16 text-center sm:px-16">
            <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-black/20 blur-3xl" />
            <h2 className="relative text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              {settings?.ctaTitle || "Ready to simplify your payments?"}
            </h2>
            <p className="relative mx-auto mt-4 max-w-xl text-emerald-50/90">
              {settings?.ctaSubtitle ||
                "Join thousands who top up, binge and stay powered with SaurinkuData. Your first transaction is 60 seconds away."}
            </p>
            <div className="relative mt-8 flex flex-col justify-center gap-4 sm:flex-row">
              <TrackedLink
                href="/register"
                trackEvent="signup"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-7 py-3.5 text-base font-semibold text-emerald-700 shadow-lg transition-transform hover:scale-[1.03]"
              >
                Get started free
                <ArrowRight className="h-4 w-4" />
              </TrackedLink>
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/30 px-7 py-3.5 text-base font-semibold text-white transition-colors hover:bg-white/10"
              >
                Sign in
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="relative scroll-mt-20 border-t border-white/5 px-6 py-16">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-sm font-semibold uppercase tracking-widest text-emerald-400">Contact us</span>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              We are here to <span className="gradient-text">help</span>
            </h2>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-3">
            <a
              href="mailto:saurinkudata@gmail.com"
              className="group flex items-start gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur transition-colors hover:border-emerald-400/30"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-300">
                <Mail className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-white">Email</p>
                <p className="mt-1 break-all text-sm text-slate-400 group-hover:text-slate-200">saurinkudata@gmail.com</p>
              </div>
            </a>

            <a
              href="https://wa.me/2347067859257"
              target="_blank"
              rel="noreferrer"
              className="group flex items-start gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur transition-colors hover:border-emerald-400/30"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-300">
                <MessageCircle className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-white">WhatsApp</p>
                <p className="mt-1 text-sm text-slate-400 group-hover:text-slate-200">07067859257</p>
              </div>
            </a>

            <div className="flex items-start gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-300">
                <MapPin className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-white">Address</p>
                <p className="mt-1 text-sm text-slate-400">No L4 Yamusa Road, Kawo, Kaduna</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative border-t border-white/5 px-6 py-12">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col items-center justify-between gap-8 md:flex-row">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-gradient">
                <Bolt className="h-4 w-4 text-white" />
              </span>
              <span className="text-lg font-bold tracking-tight text-white">
                Saurinku<span className="gradient-text">Data</span>
              </span>
            </div>

            <nav className="flex flex-wrap items-center justify-center gap-6 text-sm text-slate-400">
              <a href="#services" className="transition-colors hover:text-white">Services</a>
              <a href="#how" className="transition-colors hover:text-white">How it works</a>
              <a href="#why" className="transition-colors hover:text-white">Why us</a>
              <a href="#faq" className="transition-colors hover:text-white">FAQ</a>
              <a href="#contact" className="transition-colors hover:text-white">Contact</a>
              <Link href="/login" className="transition-colors hover:text-white">Login</Link>
            </nav>

            <div className="flex gap-4 text-sm text-slate-400">
              <span>© {new Date().getFullYear()} SaurinkuData</span>
            </div>
          </div>

          <p className="mt-8 text-center text-xs text-slate-600">
            Airtime · Data · Cable TV · Electricity · Wallet · Referrals all in one place.
          </p>
        </div>
      </footer>
    </div>
  );
}
