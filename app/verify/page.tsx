"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Zap as Bolt,
  Loader2,
  MailCheck,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import { api, getApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/components/ui/use-toast";

interface VerificationState {
  email: string;
  status: string;
  emailVerified: boolean;
  activated: boolean;
}

export default function VerifyPage() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<VerificationState | null>(null);
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [checkingLink, setCheckingLink] = useState(false);
  const [resending, setResending] = useState(false);
  const checkedToken = useRef<string | null>(null);

  const applyState = useCallback((next: VerificationState) => {
    setState(next);
    setEmail(next.email);
  }, []);

  // The email link lands here with ?token=… — confirm it straight away.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const emailParam = params.get("email");
    if (emailParam) setEmail(emailParam);

    const token = params.get("token");
    if (!token || checkedToken.current === token) return;
    checkedToken.current = token;

    setCheckingLink(true);
    api
      .post("/auth/verify-email", { token })
      .then(({ data }) => {
        applyState(data.data as VerificationState);
        toast({ title: "Email verified", description: "Your account is active. You can sign in." });
      })
      .catch((error) => {
        toast({
          title: "Link not accepted",
          description: getApiError(error),
          variant: "destructive",
        });
      })
      .finally(() => setCheckingLink(false));
  }, [applyState]);

  async function resend(event: React.FormEvent) {
    event.preventDefault();
    const address = email.trim();
    if (!address) return;
    setResending(true);
    setSentMessage(null);
    try {
      const { data } = await api.post<{ message?: string }>("/auth/verification/resend", {
        email: address,
      });
      const message =
        data?.message || "If the account needs verification, a new link is on its way.";
      setSentMessage(message);
      toast({ title: "Check your email", description: message });
    } catch (error) {
      toast({ title: "Could not resend", description: getApiError(error), variant: "destructive" });
    } finally {
      setResending(false);
    }
  }

  const emailVerified = state?.emailVerified ?? false;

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

        {state?.activated ? (
          <Card>
            <CardContent className="space-y-4 p-8 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-primary" />
              <h1 className="text-xl font-bold">Your account is verified</h1>
              <p className="text-sm text-muted-foreground">
                Your email is confirmed. You can sign in and start using your wallet.
              </p>
              <Button asChild className="w-full" size="lg">
                <Link href="/login">
                  Sign in <ArrowRight />
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            <h1 className="text-2xl font-bold tracking-tight">Verify your email</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Open the link we sent to your email address. Your account becomes active as soon as you
              open it.
            </p>

            <div className="mt-6 space-y-4">
              <Card>
                <CardContent className="space-y-4 p-5">
                  <div className="flex items-start gap-3">
                    <MailCheck
                      className={`mt-0.5 h-5 w-5 ${emailVerified ? "text-primary" : "text-muted-foreground"}`}
                    />
                    <div className="space-y-1 text-sm">
                      <p className="font-semibold">Email</p>
                      {checkingLink ? (
                        <p className="flex items-center gap-2 text-muted-foreground">
                          <Loader2 className="h-4 w-4 animate-spin" /> Checking your link...
                        </p>
                      ) : emailVerified ? (
                        <p className="text-primary">Verified.</p>
                      ) : (
                        <p className="text-muted-foreground">
                          Waiting for you to open the link sent to{" "}
                          <span className="font-medium text-foreground">{email || "your inbox"}</span>.
                        </p>
                      )}
                    </div>
                  </div>

                  {!emailVerified && (
                    <form onSubmit={resend} className="space-y-3">
                      <div className="space-y-2">
                        <Label htmlFor="email">Email address</Label>
                        <Input
                          id="email"
                          type="email"
                          placeholder="you@example.com"
                          autoComplete="email"
                          value={email}
                          onChange={(event) => {
                            setEmail(event.target.value);
                            setSentMessage(null);
                          }}
                        />
                        <p className="text-xs text-muted-foreground">
                          Type the email you signed up with if it is different.
                        </p>
                      </div>
                      {sentMessage && (
                        <p role="status" className="text-sm text-primary">
                          {sentMessage}
                        </p>
                      )}
                      <Button type="submit" className="w-full" disabled={resending || !email.trim()}>
                        {resending ? (
                          <>
                            <Loader2 className="animate-spin" /> Sending...
                          </>
                        ) : (
                          "Email me a new link"
                        )}
                      </Button>
                    </form>
                  )}
                </CardContent>
              </Card>

            </div>

            <p className="mt-8 text-center text-sm text-muted-foreground">
              Already verified?{" "}
              <Link href="/login" className="font-semibold text-primary hover:underline">
                Sign in
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
