"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Zap as Bolt, Loader2, CheckCircle2, ArrowRight } from "lucide-react";
import { api, getApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/components/ui/use-toast";
import { PASSWORD_MIN_LENGTH, passwordIssue } from "@/lib/password";

export default function ResetPasswordPage() {
  const [token, setToken] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get("token"));
    setLoaded(true);
  }, []);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const issue = passwordIssue(password);
    if (issue) {
      toast({ title: "Choose a stronger password", description: issue, variant: "destructive" });
      return;
    }
    if (password !== confirmPassword) {
      toast({ title: "Passwords do not match", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      await api.post("/auth/reset-password", { token, password });
      setDone(true);
    } catch (error) {
      toast({ title: "Reset failed", description: getApiError(error), variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 py-12 text-foreground">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-8 flex items-center justify-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-gradient">
            <Bolt className="h-4.5 w-4.5 text-white" />
          </span>
          <span className="text-lg font-bold tracking-tight">
            Saurinku<span className="gradient-text-light">Data</span>
          </span>
        </Link>

        {!loaded ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : done ? (
          <Card>
            <CardContent className="space-y-4 p-8 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-primary" />
              <h1 className="text-xl font-bold">Password changed</h1>
              <p className="text-sm text-muted-foreground">
                Sign in with your new password. Every other device has been signed out.
              </p>
              <Button asChild className="w-full" size="lg">
                <Link href="/login">
                  Sign in <ArrowRight />
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : !token ? (
          <Card>
            <CardContent className="space-y-4 p-8 text-center">
              <h1 className="text-xl font-bold">This link is incomplete</h1>
              <p className="text-sm text-muted-foreground">
                Open the reset link from your email again, or ask for a new one.
              </p>
              <Button asChild variant="outline" className="w-full">
                <Link href="/forgot-password">Send a new link</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            <h1 className="text-2xl font-bold tracking-tight">Choose a new password</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Use at least {PASSWORD_MIN_LENGTH} characters. This signs you out on every other device.
            </p>

            <form onSubmit={onSubmit} className="mt-8 space-y-5">
              <div className="space-y-2">
                <Label htmlFor="password">New password</Label>
                <PasswordInput
                  id="password"
                  placeholder={`At least ${PASSWORD_MIN_LENGTH} characters`}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm password</Label>
                <PasswordInput
                  id="confirmPassword"
                  placeholder="Repeat your new password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>

              <Button
                type="submit"
                className="w-full"
                size="lg"
                disabled={submitting || password.length < PASSWORD_MIN_LENGTH}
              >
                {submitting ? (
                  <>
                    <Loader2 className="animate-spin" /> Saving...
                  </>
                ) : (
                  "Set new password"
                )}
              </Button>
            </form>

            <p className="mt-8 text-center text-sm text-muted-foreground">
              <Link href="/login" className="font-semibold text-primary hover:underline">
                Back to sign in
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
