"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Zap as Bolt, ArrowRight, Loader2 } from "lucide-react";
import { useAuth } from "@/providers/auth-provider";
import { getApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/use-toast";

const loginSchema = z.object({
  email: z.string().email("Please enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const { login } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });
  const typedEmail = watch("email")?.trim();

  async function onSubmit(data: LoginForm) {
    setIsSubmitting(true);
    try {
      await login(data.email, data.password);
      toast({ title: "Welcome back!", description: "You have been logged in successfully." });
    } catch (error) {
      const message = error instanceof Error ? error.message : getApiError(error);
      const needsVerification = /not verified/i.test(message);
      setUnverifiedEmail(needsVerification ? data.email : null);
      toast({
        title: needsVerification ? "Verify your account" : "Login failed",
        description: message,
        variant: needsVerification ? undefined : "destructive",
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
            Welcome back to <span className="gradient-text">seamless payments.</span>
          </h2>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
            Airtime, data, cable TV and electricity — your wallet is ready when you are.
            Sign in to pick up right where you left off.
          </p>

          <div className="mt-10 space-y-3">
            {["Instant delivery on all networks", "PIN-protected transactions", "Auto-refund on failed purchases"].map(
              (point) => (
                <div key={point} className="flex items-center gap-3 text-sm text-slate-300">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-400/10 text-emerald-300">
                    ✓
                  </span>
                  {point}
                </div>
              )
            )}
          </div>
        </div>

        <p className="relative text-xs text-slate-600">
          © {new Date().getFullYear()} SaurinkuData. All rights reserved.
        </p>
      </div>

      {/* Right — form */}
      <div className="flex flex-1 items-center justify-center bg-background px-6 py-12 text-foreground">
        <div className="w-full max-w-md">
          <Link href="/" className="mb-10 flex items-center justify-center gap-2.5 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-gradient">
              <Bolt className="h-4.5 w-4.5 text-white" />
            </span>
            <span className="text-lg font-bold tracking-tight">
              Saurinku<span className="gradient-text-light">Data</span>
            </span>
          </Link>

          <h1 className="text-2xl font-bold tracking-tight">Sign in to your account</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Enter your details to access your wallet.
          </p>

          {unverifiedEmail && (
            <div className="mt-6 rounded-xl border border-primary/25 bg-accent p-3.5 text-sm">
              <p className="text-accent-foreground">
                This account is waiting for verification. Open the email link to activate it.
              </p>
              <Link
                href={`/verify?email=${encodeURIComponent(unverifiedEmail)}`}
                className="mt-1.5 inline-flex items-center gap-1 font-semibold text-primary hover:underline"
              >
                Verify now <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-5" noValidate>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" placeholder="you@example.com" autoComplete="email" {...register("email")} />
              {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <Link
                  href="/forgot-password"
                  className="text-sm font-medium text-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <PasswordInput id="password" placeholder="Enter your password" autoComplete="current-password" {...register("password")} />
              {errors.password && <p className="text-sm text-destructive">{errors.password.message}</p>}
            </div>

            <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign In
                  <ArrowRight />
                </>
              )}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Need to verify your email?{" "}
            <Link
              href={typedEmail ? `/verify?email=${encodeURIComponent(typedEmail)}` : "/verify"}
              className="font-semibold text-primary hover:underline"
            >
              Send a new link
            </Link>
          </p>

          <p className="mt-4 text-center text-sm text-muted-foreground">
            Don&apos;t have an account?{" "}
            <Link href="/register" className="font-semibold text-primary hover:underline">
              Create one free
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
