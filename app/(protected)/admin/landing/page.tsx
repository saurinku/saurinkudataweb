"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Globe, Loader2 } from "lucide-react";
import { api, getApiError } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/use-toast";

interface LandingSettings {
  mobileAppDownloadUrl: string | null;
  androidDownloadUrl: string | null;
  iosDownloadUrl: string | null;
  showMobileAppSection: boolean;
  heroTitle: string | null;
  heroSubtitle: string | null;
  announcementText: string | null;
}

export default function AdminLandingPage() {
  const queryClient = useQueryClient();
  const [settings, setSettings] = useState<LandingSettings>({
    mobileAppDownloadUrl: null,
    androidDownloadUrl: null,
    iosDownloadUrl: null,
    showMobileAppSection: false,
    heroTitle: null,
    heroSubtitle: null,
    announcementText: null,
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "landing-settings"],
    queryFn: async () => {
      const { data } = await api.get("/admin/landing-settings");
      return data.data as LandingSettings;
    },
  });

  useEffect(() => {
    if (data) setSettings(data);
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      await api.post("/admin/landing-settings", settings);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "landing-settings"] });
      queryClient.invalidateQueries({ queryKey: ["landing-settings"] });
      toast({ title: "Landing page settings saved" });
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

  const update = (patch: Partial<LandingSettings>) => setSettings((s) => ({ ...s, ...patch }));

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <Globe className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Landing Page</h1>
          <p className="text-sm text-muted-foreground">
            Manage the mobile app download link and a few texts shown on the public landing page.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Mobile app</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-border/70 p-4">
            <div>
              <p className="text-sm font-semibold">Show the mobile app section</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Turns the download section on or off. It also appears automatically when you add a download link.
              </p>
            </div>
            <Switch
              checked={settings.showMobileAppSection}
              onCheckedChange={(checked) => update({ showMobileAppSection: checked })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="mobileAppDownloadUrl">Mobile app download link</Label>
            <Input
              id="mobileAppDownloadUrl"
              value={settings.mobileAppDownloadUrl ?? ""}
              onChange={(e) => update({ mobileAppDownloadUrl: e.target.value || null })}
              placeholder="https://..."
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="androidDownloadUrl">Android download link</Label>
            <Input
              id="androidDownloadUrl"
              value={settings.androidDownloadUrl ?? ""}
              onChange={(e) => update({ androidDownloadUrl: e.target.value || null })}
              placeholder="https://play.google.com/..."
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="iosDownloadUrl">iPhone download link</Label>
            <Input
              id="iosDownloadUrl"
              value={settings.iosDownloadUrl ?? ""}
              onChange={(e) => update({ iosDownloadUrl: e.target.value || null })}
              placeholder="https://apps.apple.com/..."
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Texts</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="heroTitle">Hero title</Label>
            <Input
              id="heroTitle"
              value={settings.heroTitle ?? ""}
              onChange={(e) => update({ heroTitle: e.target.value || null })}
              placeholder="Airtime, data & bills — sorted in seconds."
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="heroSubtitle">Hero subtitle</Label>
            <Input
              id="heroSubtitle"
              value={settings.heroSubtitle ?? ""}
              onChange={(e) => update({ heroSubtitle: e.target.value || null })}
              placeholder="One wallet for everything..."
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="announcementText">Announcement banner text</Label>
            <Input
              id="announcementText"
              value={settings.announcementText ?? ""}
              onChange={(e) => update({ announcementText: e.target.value || null })}
              placeholder="New: download our mobile app..."
            />
          </div>
        </CardContent>
      </Card>

      <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
        {saveMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Save settings
      </Button>
    </div>
  );
}
