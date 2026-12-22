"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Users, Loader2, Plus, Trash2 } from "lucide-react";
import { api, getApiError } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/components/ui/use-toast";
import { normalizePhoneNumber } from "@/lib/utils";

const beneficiaryFormSchema = z
  .object({
    type: z.enum(["AIRTIME", "DATA", "CABLE", "ELECTRICITY"]),
    name: z.string().min(1, "Name is required").max(100),
    identifier: z.string().min(1, "Please enter the phone, smartcard or meter number").max(50),
    providerCode: z.string().optional(),
    networkCode: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.type !== "AIRTIME" && data.type !== "DATA") return;
    if (!data.networkCode) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["networkCode"],
        message: "Please select a network",
      });
    }
    if (data.identifier && !/^\+234\d{10}$/.test(normalizePhoneNumber(data.identifier))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["identifier"],
        message: "Enter a valid Nigerian phone number",
      });
    }
  });

type BeneficiaryForm = z.infer<typeof beneficiaryFormSchema>;

const typeLabels: Record<string, string> = {
  AIRTIME: "Airtime",
  DATA: "Data",
  CABLE: "Cable TV",
  ELECTRICITY: "Electricity",
};

export default function BeneficiariesPage() {
  const queryClient = useQueryClient();
  const [filterType, setFilterType] = useState<string>("");
  const [formType, setFormType] = useState<string>("AIRTIME");

  const { data: beneficiaries, isLoading } = useQuery({
    queryKey: ["beneficiaries", filterType],
    queryFn: async () => {
      const { data } = await api.get(`/beneficiaries${filterType ? `?type=${filterType}` : ""}`);
      return data.data;
    },
  });

  const { data: networks } = useQuery({
    queryKey: ["airtime", "networks"],
    queryFn: async () => {
      const { data } = await api.get("/airtime/networks");
      return data.data;
    },
  });

  const { data: cableProviders } = useQuery({
    queryKey: ["cable", "providers"],
    queryFn: async () => {
      const { data } = await api.get("/cable/providers");
      return data.data;
    },
  });

  const { data: discos } = useQuery({
    queryKey: ["electricity", "discos"],
    queryFn: async () => {
      const { data } = await api.get("/electricity/discos");
      return data.data;
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<BeneficiaryForm>({
    resolver: zodResolver(beneficiaryFormSchema),
    defaultValues: { type: "AIRTIME" },
  });

  const createMutation = useMutation({
    mutationFn: async (data: BeneficiaryForm) => {
      await api.post("/beneficiaries", {
        type: data.type,
        name: data.name,
        identifier: data.identifier,
        ...(data.networkCode ? { networkCode: data.networkCode } : {}),
        ...(data.providerCode ? { providerCode: data.providerCode } : {}),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["beneficiaries"] });
      reset({ type: formType as BeneficiaryForm["type"], name: "", identifier: "" });
      toast({ title: "Beneficiary saved" });
    },
    onError: (error) => {
      toast({ title: "Failed", description: getApiError(error), variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/beneficiaries/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["beneficiaries"] });
      toast({ title: "Beneficiary removed" });
    },
    onError: (error) => {
      toast({ title: "Failed", description: getApiError(error), variant: "destructive" });
    },
  });

  function onSelectType(val: string) {
    setFormType(val);
    setValue("type", val as BeneficiaryForm["type"], { shouldValidate: true });
    setValue("providerCode", "");
    setValue("networkCode", "");
  }

  const identifierLabel =
    formType === "CABLE" ? "Smartcard Number" : formType === "ELECTRICITY" ? "Meter Number" : "Phone Number";
  const identifierPlaceholder =
    formType === "CABLE" ? "e.g. 1234567890" : formType === "ELECTRICITY" ? "e.g. 12345678901" : "e.g. +2348012345678";

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="flex items-center gap-4">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Users className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Beneficiaries</h1>
          <p className="text-sm text-muted-foreground">Save frequently used numbers for quick purchases</p>
        </div>
      </div>

      {/* Add beneficiary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Plus className="h-4 w-4" />
            Add Beneficiary
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleSubmit((data) => createMutation.mutate(data))}
            className="grid gap-4 sm:grid-cols-2"
          >
            <div className="space-y-2">
              <Label>Type</Label>
              <Select value={formType} onValueChange={onSelectType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="AIRTIME">Airtime</SelectItem>
                  <SelectItem value="DATA">Data</SelectItem>
                  <SelectItem value="CABLE">Cable TV</SelectItem>
                  <SelectItem value="ELECTRICITY">Electricity</SelectItem>
                </SelectContent>
              </Select>
              {errors.type && <p className="text-sm text-destructive">{errors.type.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" placeholder="e.g. Mum" {...register("name")} />
              {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
            </div>

            {(formType === "AIRTIME" || formType === "DATA") && (
              <div className="space-y-2">
                <Label>Network</Label>
                <Select
                  value={watch("networkCode") ?? ""}
                  onValueChange={(val) => setValue("networkCode", val, { shouldValidate: true })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select network" />
                  </SelectTrigger>
                  <SelectContent>
                    {networks?.map((n: Record<string, string>) => (
                      <SelectItem key={n.code} value={n.code}>
                        {n.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.networkCode && <p className="text-sm text-destructive">{errors.networkCode.message}</p>}
              </div>
            )}

            {formType === "CABLE" && (
              <div className="space-y-2">
                <Label>Provider</Label>
                <Select onValueChange={(val) => setValue("providerCode", val, { shouldValidate: true })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select provider" />
                  </SelectTrigger>
                  <SelectContent>
                    {cableProviders?.map((p: Record<string, string>) => (
                      <SelectItem key={p.code} value={p.code}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.providerCode && <p className="text-sm text-destructive">{errors.providerCode.message}</p>}
              </div>
            )}

            {formType === "ELECTRICITY" && (
              <div className="space-y-2">
                <Label>Disco</Label>
                <Select onValueChange={(val) => setValue("providerCode", val, { shouldValidate: true })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select disco" />
                  </SelectTrigger>
                  <SelectContent>
                    {discos?.map((d: Record<string, string>) => (
                      <SelectItem key={d.code} value={d.code}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.providerCode && <p className="text-sm text-destructive">{errors.providerCode.message}</p>}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="identifier">{identifierLabel}</Label>
              <Input id="identifier" placeholder={identifierPlaceholder} {...register("identifier")} />
              {errors.identifier && <p className="text-sm text-destructive">{errors.identifier.message}</p>}
            </div>

            <div className="sm:col-span-2">
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Save Beneficiary
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* List */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Saved Beneficiaries</CardTitle>
          <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="All types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              <SelectItem value="AIRTIME">Airtime</SelectItem>
              <SelectItem value="DATA">Data</SelectItem>
              <SelectItem value="CABLE">Cable TV</SelectItem>
              <SelectItem value="ELECTRICITY">Electricity</SelectItem>
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : !beneficiaries?.length ? (
            <p className="py-8 text-center text-muted-foreground">No beneficiaries saved yet</p>
          ) : (
            <div className="space-y-3">
              {beneficiaries.map((b: Record<string, unknown>) => (
                <div key={b.id as string} className="flex items-center justify-between rounded-xl border border-border/60 p-4 transition-colors hover:bg-muted/40">
                  <div>
                    <p className="text-sm font-medium">{b.name as string}</p>
                    <p className="text-xs text-muted-foreground">
                      {b.identifier as string}
                      {b.providerCode ? ` · ${b.providerCode as string}` : ""}
                      {b.networkCode ? ` · ${b.networkCode as string}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant="secondary">{typeLabels[b.type as string] ?? (b.type as string)}</Badge>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${b.name as string}`}
                      onClick={() => deleteMutation.mutate(b.id as string)}
                      disabled={deleteMutation.isPending}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
