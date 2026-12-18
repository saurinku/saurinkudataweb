"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Wallet } from "lucide-react";
import { api, getApiError } from "@/lib/api";
import { formatNaira } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/use-toast";

interface FundingFeeSettings {
  enabled: boolean;
  amountKobo: number;
}

interface FundingFeeCollected {
  totalKobo: number;
  count: number;
  todayKobo: number;
  todayCount: number;
  monthKobo: number;
  monthCount: number;
}

export default function AdminFundingFeePage() {
  const queryClient = useQueryClient();
  const [enabled, setEnabled] = useState(false);
  const [amount, setAmount] = useState("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "funding-fee"],
    queryFn: async () => {
      const { data } = await api.get("/admin/funding-fee");
      return data.data as FundingFeeSettings;
    },
  });

  const collected = useQuery({
    queryKey: ["admin", "funding-fee", "collected"],
    queryFn: async () => {
      const { data } = await api.get("/admin/funding-fee/collected");
      return data.data as FundingFeeCollected;
    },
  });

  useEffect(() => {
    if (!data) return;
    setEnabled(data.enabled);
    setAmount(data.amountKobo > 0 ? (data.amountKobo / 100).toFixed(2) : "");
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const amountValue = Number(amount) || 0;
      if (enabled && amountValue <= 0) {
        throw new Error("Enter a fee amount greater than zero.");
      }
      await api.post("/admin/funding-fee", { enabled, amount: amountValue });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "funding-fee"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "reports"] });
      queryClient.invalidateQueries({ queryKey: ["funding"] });
      queryClient.invalidateQueries({ queryKey: ["pricing"] });
      toast({ title: "Funding fee saved" });
    },
    onError: (err) => toast({ title: "Save failed", description: getApiError(err), variant: "destructive" }),
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (error) {
    return <p className="text-destructive">{getApiError(error)}</p>;
  }

  const amountKobo = Math.round((Number(amount) || 0) * 100);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Wallet className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Wallet Funding Fee</h1>
          <p className="text-sm text-muted-foreground">
            Set the platform fee taken from each wallet funding. Changes apply at once.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader><CardTitle className="text-sm text-muted-foreground">Fee collected (all time)</CardTitle></CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatNaira(collected.data?.totalKobo ?? 0)}</p>
            <p className="text-xs text-muted-foreground">{collected.data?.count ?? 0} funded top-ups</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm text-muted-foreground">This month</CardTitle></CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatNaira(collected.data?.monthKobo ?? 0)}</p>
            <p className="text-xs text-muted-foreground">{collected.data?.monthCount ?? 0} funded top-ups</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm text-muted-foreground">Today</CardTitle></CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatNaira(collected.data?.todayKobo ?? 0)}</p>
            <p className="text-xs text-muted-foreground">{collected.data?.todayCount ?? 0} funded top-ups</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between text-base">
            <span>Fee status</span>
            <span className="flex items-center gap-2">
              <span className={enabled ? "text-sm text-green-600" : "text-sm text-muted-foreground"}>
                {enabled ? "On" : "Off"}
              </span>
              <Switch checked={enabled} onCheckedChange={setEnabled} />
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="fundingFee">Fee amount (₦)</Label>
            <Input
              id="fundingFee"
              inputMode="decimal"
              placeholder="50.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              The fee is taken from the amount the customer funds. For example, a ₦1,000 funding with a{" "}
              {formatNaira(amountKobo)} fee credits the wallet with{" "}
              {formatNaira(Math.max(0, 100_000 - amountKobo))}.
            </p>
          </div>

          <div className="rounded-md border bg-muted/40 p-4 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">
              {enabled ? "Fee is on" : "Fee is off"}
            </p>
            <p className="mt-2">
              {enabled
                ? `Customers are told about the ${formatNaira(amountKobo)} fee before they fund. The fee is deducted when the money arrives. Funding below the fee is held for support.`
                : "No platform fee is charged on wallet funding."}
            </p>
          </div>

          <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
            {saveMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save settings
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
