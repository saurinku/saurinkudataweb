"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import { Zap as Bolt, Gift, Loader2 } from "lucide-react";
import { useAuth } from "@/providers/auth-provider";
import { api, getApiError } from "@/lib/api";
import { trackLandingEvent } from "@/components/landing/tracker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/use-toast";
import { normalizePhoneNumber } from "@/lib/utils";
import { PASSWORD_MIN_LENGTH, strongPasswordSchema } from "@/lib/password";

const registerSchema = z
  .object({
    firstName: z.string().min(2, "First name must be at least 2 characters"),
    lastName: z.string().min(2, "Last name must be at least 2 characters"),
    username: z
      .string()
      .min(3, "Username must be at least 3 characters")
      .max(20, "Username must be at most 20 characters")
      .regex(/^[a-zA-Z0-9_]+$/, "Use letters, numbers or underscore only"),
    email: z.string().email("Please enter a valid email"),
    phone: z
      .string()
      .trim()
      .transform(normalizePhoneNumber)
      .refine((value) => /^\+?[1-9]\d{6,14}$/.test(value), "Please enter a valid phone number"),
    password: strongPasswordSchema,
    confirmPassword: z.string(),
    referralCode: z.string().optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type RegisterForm = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const { register: registerUser } = useAuth();
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: referralProgram } = useQuery({
    queryKey: ["public", "referral-program"],
    queryFn: async () => {
      try {
        const { data } = await api.get("/public/referral-program");
        return data.data as { enabled: boolean; referrerBonusKobo: number; refereeBonusKobo: number };
      } catch {
        return null; // Banner is optional — never block registration on it
      }
    },
    staleTime: 60_000,
  });

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
  });

  // A shared referral link (/register?ref=username) fills the referrer field.
  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get("ref");
    if (ref) setValue("referralCode", ref.replace(/^@/, "").trim());
  }, [setValue]);

  async function onSubmit(data: RegisterForm) {
    setIsSubmitting(true);
    try {
      const { confirmPassword: _, ...submitData } = data;
      await registerUser(submitData);
      trackLandingEvent("signup");
      toast({
        title: "Account created",
        description: "Open the link we emailed you to activate your account.",
      });
      router.push(`/verify?email=${encodeURIComponent(data.email)}`);
    } catch (error) {
      const message = getApiError(error);
      // An unverified account is not a dead end: the API sent a fresh link.
      if (/not verified yet/i.test(message)) {
        toast({ title: "Verify your account", description: message });
        router.push(`/verify?email=${encodeURIComponent(data.email)}`);
        return;
      }
      toast({
        title: "Registration failed",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-[#060a09] text-slate-100">
      {/* Left — brand panel */}
      <div className="relative hidden w-[42%] flex-col justify-between overflow-hidden bg-mesh-dark p-12 lg:flex">
        <div className="pointer-events-none absolute inset-0 bg-grid-faint" />
        <Link href="/" className="relative flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-gradient shadow-lg shadow-emerald-500/30">
            <Bolt className="h-4.5 w-4.5 text-white" />
          </span>
          <span className="text-lg font-bold tracking-tight">
            Saurinku<span className="gradient-text">Data</span>
          </span>
        </Link>

        <div className="relative">
          <h2 className="text-3xl font-bold leading-tight">
            Join thousands paying <span className="gradient-text">smarter every day.</span>
          </h2>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
            One account for airtime, data, cable TV, electricity and more — with a
            wallet that keeps every kobo accountable.
          </p>

          <div className="mt-10 grid grid-cols-2 gap-3">
            {[
              { icon: "📱", label: "Airtime & Data" },
              { icon: "📺", label: "Cable TV" },
              { icon: "⚡", label: "Electricity" },
              { icon: "🎁", label: "Referral Cash" },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-slate-300 backdrop-blur"
              >
                <span>{item.icon}</span>
                {item.label}
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-slate-600">
          © {new Date().getFullYear()} SaurinkuData. All rights reserved.
        </p>
      </div>

      {/* Right — form */}
      <div className="flex flex-1 items-center justify-center bg-background px-6 py-12 text-foreground">
        <div className="w-full max-w-md">
          <Link href="/" className="mb-8 flex items-center justify-center gap-2.5 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-gradient">
              <Bolt className="h-4.5 w-4.5 text-white" />
            </span>
            <span className="text-lg font-bold tracking-tight">
              Saurinku<span className="gradient-text-light">Data</span>
            </span>
          </Link>

          <h1 className="text-2xl font-bold tracking-tight">Create your account</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Free to join — set up in under a minute. Confirm your email, and nobody has to approve
            you by hand.
          </p>

          {referralProgram?.enabled && (
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-primary/25 bg-accent p-3.5 text-sm">
              <Gift className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <p className="text-accent-foreground">
                {referralProgram.refereeBonusKobo > 0
                  ? "Referral programme is active — enter a friend's code below and get a welcome bonus in your wallet after you verify your email!"
                  : "Referral programme is active — have a friend's code? Enter it below to support them."}
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-5" noValidate>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">First Name</Label>
                <Input id="firstName" placeholder="John" {...register("firstName")} />
                {errors.firstName && <p className="text-sm text-destructive">{errors.firstName.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last Name</Label>
                <Input id="lastName" placeholder="Doe" {...register("lastName")} />
                {errors.lastName && <p className="text-sm text-destructive">{errors.lastName.message}</p>}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                placeholder="e.g. adaeze"
                autoComplete="username"
                {...register("username")}
              />
              {errors.username && <p className="text-sm text-destructive">{errors.username.message}</p>}
              <p className="text-xs text-muted-foreground">
                Friends use this username to refer you. It cannot be changed later.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" placeholder="you@example.com" autoComplete="email" {...register("email")} />
              {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Phone Number</Label>
              <Input id="phone" type="tel" placeholder="0803 123 4567" autoComplete="tel" {...register("phone")} />
              {errors.phone && <p className="text-sm text-destructive">{errors.phone.message}</p>}
              <p className="text-xs text-muted-foreground">You can type 0803… or +234…</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <PasswordInput id="password" placeholder={`At least ${PASSWORD_MIN_LENGTH} characters`} autoComplete="new-password" {...register("password")} />
                {errors.password && <p className="text-sm text-destructive">{errors.password.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm Password</Label>
                <PasswordInput id="confirmPassword" placeholder="Repeat your password" autoComplete="new-password" {...register("confirmPassword")} />
                {errors.confirmPassword && (
                  <p className="text-sm text-destructive">{errors.confirmPassword.message}</p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="referralCode">Referrer username (optional)</Label>
              <Input id="referralCode" placeholder="Enter their username" {...register("referralCode")} />
              <p className="text-xs text-muted-foreground">
                A referral link fills this for you.
              </p>
            </div>

            <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="animate-spin" />
                  Creating account...
                </>
              ) : (
                "Create Account"
              )}
            </Button>
          </form>

          <p className="mt-8 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-primary hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
