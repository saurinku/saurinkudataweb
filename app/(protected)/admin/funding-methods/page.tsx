"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, SlidersHorizontal } from "lucide-react";
import { api, getApiError } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/use-toast";

interface FundingMethods {
  bankTransfer: boolean;
  dynamicAccount: boolean;
  coupon: boolean;
  online: boolean;
}

const ROWS: Array<{
  key: keyof FundingMethods;
  title: string;
  description: string;
}> = [
  {
    key: "bankTransfer",
    title: "Automated bank transfer (reserved account)",
    description: "Static account number from Monnify. Needs BVN or NIN.",
  },
  {
    key: "dynamicAccount",
    title: "Dynamic account number (no KYC)",
    description: "One-time Monnify account number that expires after about 40 minutes.",
  },
  {
    key: "coupon",
    title: "Coupon funding",
    description: "Customers can apply a coupon code created by admin or finance.",
  },
  {
    key: "online",
    title: "Card / online payment",
    description: "Paystack checkout, or simulated funding in development mode.",
  },
];

export default function AdminFundingMethodsPage() {
  const queryClient = useQueryClient();
  const [methods, setMethods] = useState<FundingMethods>({
    bankTransfer: true,
    dynamicAccount: true,
    coupon: true,
    online: true,
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "funding-methods"],
    queryFn: async () => {
      const { data } = await api.get("/admin/funding-methods");
      return data.data as FundingMethods;
    },
  });

  useEffect(() => {
    if (data) setMethods(data);
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      await api.post("/admin/funding-methods", methods);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "funding-methods"] });
      queryClient.invalidateQueries({ queryKey: ["funding"] });
      toast({ title: "Funding methods saved" });
    },
    onError: (err) =>
      toast({ title: "Save failed", description: getApiError(err), variant: "destructive" }),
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

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <SlidersHorizontal className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Funding Methods</h1>
          <p className="text-sm text-muted-foreground">
            Turn wallet funding methods on or off. Changes apply at once.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Available methods</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {ROWS.map((row) => (
            <div key={row.key} className="flex items-start justify-between gap-4 rounded-xl border border-border/70 p-4">
              <div>
                <p className="text-sm font-semibold">{row.title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{row.description}</p>
              </div>
              <Switch
                checked={methods[row.key]}
                onCheckedChange={(checked) =>
                  setMethods((m) => ({ ...m, [row.key]: checked }))
                }
              />
            </div>
          ))}
          <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
            {saveMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save settings
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
