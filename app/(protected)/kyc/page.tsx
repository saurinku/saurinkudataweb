"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ShieldCheck,
  Loader2,
  Copy,
  Check,
  CreditCard,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { api, getApiError } from "@/lib/api";
import { toast } from "@/components/ui/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface FundingAccount {
  provider: string;
  simulated: boolean;
  bankTransfer: boolean;
  account: {
    accountNumber: string;
    bankName: string;
    accountName: string;
  } | null;
  accounts?: Array<{
    accountNumber: string;
    bankName: string;
    accountName: string;
  }>;
  kyc: {
    tier: number;
    identityVerified: boolean;
  };
  identityCheck: { available: boolean; simulated: boolean };
}

export default function KycPage() {
  const [identityType, setIdentityType] = useState<"bvn" | "nin">("bvn");
  const [identityNumber, setIdentityNumber] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [fullName, setFullName] = useState("");
  const [copied, setCopied] = useState(false);
  const queryClient = useQueryClient();

  const fundingQuery = useQuery({
    queryKey: ["funding", "account"],
    queryFn: async () => {
      const { data } = await api.get("/wallet/funding/account");
      return data.data as FundingAccount;
    },
    retry: false,
  });

  const profileQuery = useQuery({
    queryKey: ["user", "me"],
    queryFn: async () => {
      const { data } = await api.get("/users/me");
      return data.data as { email?: string; firstName?: string; lastName?: string };
    },
    retry: false,
  });

  const kycMutation = useMutation({
    mutationFn: async () => {
      const body = {
        identityType,
        identityNumber: identityNumber.trim(),
        dateOfBirth: dateOfBirth.trim() || undefined,
        fullName: fullName.trim() || undefined,
      };
      if (fundingQuery.data?.bankTransfer) {
        const { data } = await api.post("/wallet/funding/kyc", body);
        return data.data as FundingAccount;
      }
      const { data } = await api.post("/wallet/funding/verify-identity", body);
      return data.data;
    },
    onSuccess: (res) => {
      toast({ title: "Identity verified", description: "Your KYC is complete." });
      setIdentityNumber("");
      queryClient.invalidateQueries({ queryKey: ["funding"] });
      queryClient.invalidateQueries({ queryKey: ["wallet"] });
    },
    onError: (err) => toast({ title: "Could not verify identity", description: getApiError(err), variant: "destructive" }),
  });

  const copyAccount = async (num: string) => {
    try {
      await navigator.clipboard.writeText(num);
      setCopied(true);
      toast({ title: "Account number copied" });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: "Could not copy", variant: "destructive" });
    }
  };

  const accounts =
    (kycMutation.data as FundingAccount | undefined)?.accounts ??
    fundingQuery.data?.accounts ??
    (fundingQuery.data?.account ? [fundingQuery.data.account] : []);
  const hasAccount = accounts.length > 0;
  const isVerified = hasAccount ||
    (kycMutation.data as FundingAccount | undefined)?.kyc?.identityVerified ||
    fundingQuery.data?.kyc?.identityVerified ||
    false;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="flex items-center gap-4">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
          <ShieldCheck className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">KYC</h1>
          <p className="text-sm text-muted-foreground">Verify your identity to unlock wallet funding</p>
        </div>
      </div>

      {hasAccount ? (
        <Card className="border-emerald-500/30">
          <CardContent className="flex items-center gap-3 p-5">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            <p className="font-medium text-emerald-700 dark:text-emerald-400">
              Your account is verified.
            </p>
          </CardContent>
        </Card>
      ) : null}

      {!hasAccount && fundingQuery.data?.bankTransfer ? (
        <Card className="border-border/70">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <CreditCard className="h-5 w-5 text-primary" />
            Verify identity
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {fundingQuery.isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                Enter either your BVN or your NIN with your date of birth. We do not store the number.
                {fundingQuery.data?.bankTransfer
                  ? " A reserved bank account is created to receive transfers."
                  : " Your identity is checked with our provider."}
              </p>
              {profileQuery.data?.email ? (
                <div>
                  <label className="text-xs text-muted-foreground">Email on file</label>
                  <Input value={profileQuery.data.email} disabled />
                </div>
              ) : null}
              <div className="flex gap-3">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    checked={identityType === "bvn"}
                    onChange={() => setIdentityType("bvn")}
                  />
                  BVN
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    checked={identityType === "nin"}
                    onChange={() => setIdentityType("nin")}
                  />
                  NIN
                </label>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">
                  {identityType === "bvn" ? "BVN (11 digits)" : "NIN (11 digits)"}
                </label>
                <Input
                  value={identityNumber}
                  onChange={(e) => setIdentityNumber(e.target.value.replace(/\D/g, "").slice(0, 11))}
                  placeholder="12345678901"
                  inputMode="numeric"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Full name as on your BVN or NIN</label>
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="As it appears on your identity"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Date of birth</label>
                <Input
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  max={new Date().toISOString().slice(0, 10)}
                />
              </div>
              <Button
                onClick={() => kycMutation.mutate()}
                disabled={kycMutation.isPending || identityNumber.length !== 11 || !dateOfBirth || fullName.trim().length < 3}
              >
                {kycMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Generate static account
              </Button>
              {!fundingQuery.data?.identityCheck?.available && !fundingQuery.data?.bankTransfer ? (
                <p className="text-xs text-muted-foreground">Identity check is not configured.</p>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>
      ) : null}

      {!hasAccount && !fundingQuery.data?.bankTransfer && !fundingQuery.isLoading ? (
        <Card className="border-border/70">
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">
              KYC is not needed right now because bank transfer funding is turned off.
            </p>
          </CardContent>
        </Card>
      ) : null}


    </div>
  );
}