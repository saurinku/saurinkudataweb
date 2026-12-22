"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Megaphone,
  Loader2,
  Trash2,
  Send,
  Pencil,
  X,
  Users,
  Eye,
  Image as ImageIcon,
  Video,
} from "lucide-react";
import { api, getApiError } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/components/ui/use-toast";

const TONES = [
  { value: "PROMO", label: "Promo" },
  { value: "INFO", label: "Info" },
  { value: "WARNING", label: "Warning" },
  { value: "OUTAGE", label: "Outage" },
] as const;

const DISPLAY_TYPES = [
  { value: "BANNER", label: "Banner — top of every page" },
  { value: "OVERLAY", label: "Overlay — pop-up on the dashboard" },
  { value: "SIDE", label: "Side — floating panel on the right" },
] as const;

const DISPLAY_LABELS: Record<string, string> = Object.fromEntries(
  DISPLAY_TYPES.map((d) => [d.value, d.label]),
);

const AUDIENCES = [
  { value: "ALL", label: "All users" },
  { value: "NEW_USERS", label: "New users (last 30 days)" },
  { value: "AIRTIME", label: "Users who bought airtime" },
  { value: "DATA", label: "Users who bought data" },
  { value: "CABLE", label: "Users who bought cable TV" },
  { value: "ELECTRICITY", label: "Users who bought electricity" },
  { value: "EDUCATION", label: "Users who bought WAEC pins" },
  { value: "INSURANCE", label: "Users who bought insurance" },
] as const;

const AUDIENCE_LABELS: Record<string, string> = Object.fromEntries(
  AUDIENCES.map((a) => [a.value, a.label]),
);

interface Announcement {
  id: string;
  title: string;
  body: string;
  isActive: boolean;
  tone: string;
  audience: string;
  displayType: string;
  imageUrl: string | null;
  videoUrl: string | null;
  ctaLabel: string | null;
  ctaUrl: string | null;
  startsAt: string | null;
  endsAt: string | null;
  hideAfterDismiss: boolean;
  createdAt: string;
  seenCount: number;
  dismissedCount: number;
  createdByName: string | null;
}

interface FormState {
  title: string;
  message: string;
  tone: string;
  audience: string;
  displayType: string;
  imageUrl: string;
  videoUrl: string;
  ctaLabel: string;
  ctaUrl: string;
  startsAt: string;
  endsAt: string;
  hideAfterDismiss: boolean;
}

const EMPTY_FORM: FormState = {
  title: "",
  message: "",
  tone: "PROMO",
  audience: "ALL",
  displayType: "BANNER",
  imageUrl: "",
  videoUrl: "",
  ctaLabel: "",
  ctaUrl: "",
  startsAt: "",
  endsAt: "",
  hideAfterDismiss: false,
};

/** ISO timestamp → value for a datetime-local input (local time). */
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function statusOf(announcement: Announcement): { label: string; variant: "success" | "warning" | "secondary" | "info" } {
  if (!announcement.isActive) return { label: "Off", variant: "secondary" };
  const now = Date.now();
  if (announcement.startsAt && new Date(announcement.startsAt).getTime() > now) {
    return { label: "Scheduled", variant: "info" };
  }
  if (announcement.endsAt && new Date(announcement.endsAt).getTime() < now) {
    return { label: "Ended", variant: "warning" };
  }
  return { label: "Live", variant: "success" };
}

export default function AdminAnnouncementsPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);

  const { data: announcements, isLoading, error } = useQuery({
    queryKey: ["admin", "announcements"],
    queryFn: async () => {
      const { data } = await api.get("/admin/announcements");
      return data.data as Announcement[];
    },
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin", "announcements"] });
    queryClient.invalidateQueries({ queryKey: ["announcements", "active"] });
  };

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
  };

  const payload = () => ({
    title: form.title.trim(),
    body: form.message.trim(),
    tone: form.tone,
    audience: form.audience,
    displayType: form.displayType,
    imageUrl: form.imageUrl.trim() || null,
    videoUrl: form.videoUrl.trim() || null,
    ctaLabel: form.ctaLabel.trim() || null,
    ctaUrl: form.ctaUrl.trim() || null,
    startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null,
    endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
    hideAfterDismiss: form.hideAfterDismiss,
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      await api.post("/admin/announcements", { ...payload(), isActive: true });
    },
    onSuccess: () => {
      resetForm();
      invalidate();
      toast({ title: "Announcement published", description: "Users will see it while it is live." });
    },
    onError: (err) =>
      toast({ title: "Couldn't publish", description: getApiError(err), variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.patch(`/admin/announcements/${id}`, payload());
    },
    onSuccess: () => {
      resetForm();
      invalidate();
      toast({ title: "Announcement updated" });
    },
    onError: (err) =>
      toast({ title: "Couldn't save", description: getApiError(err), variant: "destructive" }),
  });

  const toggleMutation = useMutation({
    mutationFn: async (announcement: Announcement) => {
      await api.patch(`/admin/announcements/${announcement.id}`, {
        isActive: !announcement.isActive,
      });
    },
    onSuccess: () => invalidate(),
    onError: (err) =>
      toast({ title: "Couldn't update", description: getApiError(err), variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/admin/announcements/${id}`);
    },
    onSuccess: () => {
      invalidate();
      toast({ title: "Announcement deleted" });
    },
    onError: (err) =>
      toast({ title: "Couldn't delete", description: getApiError(err), variant: "destructive" }),
  });

  const startEditing = (announcement: Announcement) => {
    setEditingId(announcement.id);
    setForm({
      title: announcement.title,
      message: announcement.body,
      tone: announcement.tone,
      audience: announcement.audience,
      displayType: announcement.displayType ?? "BANNER",
      imageUrl: announcement.imageUrl ?? "",
      videoUrl: announcement.videoUrl ?? "",
      ctaLabel: announcement.ctaLabel ?? "",
      ctaUrl: announcement.ctaUrl ?? "",
      startsAt: toLocalInput(announcement.startsAt),
      endsAt: toLocalInput(announcement.endsAt),
      hideAfterDismiss: announcement.hideAfterDismiss,
    });
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const canSubmit =
    form.title.trim().length >= 3 &&
    form.message.trim().length >= 3 &&
    (!!form.ctaLabel.trim() === !!form.ctaUrl.trim()) &&
    !(form.imageUrl.trim() && form.videoUrl.trim());

  const saving = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Megaphone className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Announcements</h1>
          <p className="text-sm text-muted-foreground">
            Post promo news or service notices. The live announcement shows across the app and on
            every dashboard until you turn it off.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">
            {editingId ? "Edit announcement" : "New announcement"}
          </CardTitle>
          {editingId && (
            <Button variant="ghost" size="sm" onClick={resetForm}>
              <X className="mr-1 h-4 w-4" /> Cancel edit
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              placeholder="e.g. 10% off data bundles this weekend"
              maxLength={160}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="message">Message</Label>
            <textarea
              id="message"
              rows={4}
              maxLength={2000}
              placeholder="Write the full announcement users will read."
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className="flex w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm shadow-sm transition-all placeholder:text-muted-foreground/70 hover:border-input/80 focus-visible:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
            />
            <p className="text-xs text-muted-foreground">{form.message.length}/2000</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Tone</Label>
              <Select value={form.tone} onValueChange={(v) => setForm({ ...form, tone: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TONES.map((tone) => (
                    <SelectItem key={tone.value} value={tone.value}>
                      {tone.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Audience</Label>
              <Select
                value={form.audience}
                onValueChange={(v) => setForm({ ...form, audience: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AUDIENCES.map((audience) => (
                    <SelectItem key={audience.value} value={audience.value}>
                      {audience.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Display style</Label>
              <Select
                value={form.displayType}
                onValueChange={(v) => setForm({ ...form, displayType: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DISPLAY_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="imageUrl">Image URL (optional)</Label>
              <Input
                id="imageUrl"
                placeholder="https://example.com/promo.jpg"
                maxLength={1000}
                value={form.imageUrl}
                onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="videoUrl">Video URL (optional)</Label>
            <Input
              id="videoUrl"
              placeholder="YouTube, Google Drive or https://example.com/promo.mp4"
              maxLength={1000}
              value={form.videoUrl}
              onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
            />
            <p className="text-xs text-muted-foreground">
              Use either an image or a video, not both. YouTube, Vimeo and Google Drive share
              links play inline, and so does a direct .mp4 link. Google Drive files must be shared
              as “Anyone with the link”.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="ctaLabel">Button label (optional)</Label>
              <Input
                id="ctaLabel"
                placeholder="Buy data now"
                maxLength={40}
                value={form.ctaLabel}
                onChange={(e) => setForm({ ...form, ctaLabel: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ctaUrl">Button link (optional)</Label>
              <Input
                id="ctaUrl"
                placeholder="/data or https://example.com/promo"
                maxLength={500}
                value={form.ctaUrl}
                onChange={(e) => setForm({ ...form, ctaUrl: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">
                Use a path like /data for an in-app page, or a full https:// link.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="startsAt">Starts (optional)</Label>
              <Input
                id="startsAt"
                type="datetime-local"
                value={form.startsAt}
                onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="endsAt">Ends (optional)</Label>
              <Input
                id="endsAt"
                type="datetime-local"
                value={form.endsAt}
                onChange={(e) => setForm({ ...form, endsAt: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">
                Leave blank to run until you switch it off.
              </p>
            </div>
          </div>

          <div className="flex items-start justify-between gap-4 rounded-xl border border-border/60 p-4">
            <div>
              <p className="text-sm font-medium">Stay hidden after a user closes it</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Off (default): it reappears on the next load while the announcement is live.
                On: closing it hides it permanently for that user.
              </p>
            </div>
            <Switch
              checked={form.hideAfterDismiss}
              onCheckedChange={(v) => setForm({ ...form, hideAfterDismiss: v })}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              onClick={() =>
                editingId ? updateMutation.mutate(editingId) : createMutation.mutate()
              }
              disabled={!canSubmit || saving}
            >
              {saving ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Send className="mr-2 h-4 w-4" />
              )}
              {editingId ? "Save changes" : "Publish announcement"}
            </Button>
            {canSubmit === false && (
              <span className="text-xs text-muted-foreground">
                Title and message need at least 3 characters; the button needs both a label and a
                link.
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Publishing a live announcement replaces whichever one is currently showing — only one
            is displayed at a time. Scheduled announcements wait for their start time.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">All announcements</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : error ? (
            <p className="text-sm text-destructive">{getApiError(error)}</p>
          ) : !announcements?.length ? (
            <div className="flex flex-col items-center py-10 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
                <Megaphone className="h-5 w-5 text-muted-foreground" />
              </span>
              <p className="mt-4 font-medium">No announcements yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Publish one above and it shows up across the app.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {announcements.map((announcement) => {
                const status = statusOf(announcement);
                return (
                  <div
                    key={announcement.id}
                    className="rounded-xl border border-border/60 p-4 transition-colors hover:bg-muted/40"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold">{announcement.title}</p>
                          <Badge variant={status.variant}>{status.label}</Badge>
                          <Badge variant="secondary">{announcement.tone}</Badge>
                          <Badge variant="secondary">
                            {DISPLAY_LABELS[announcement.displayType] ??
                              announcement.displayType ??
                              "BANNER"}
                          </Badge>
                        </div>
                        <p className="mt-1.5 whitespace-pre-line text-sm text-muted-foreground">
                          {announcement.body}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Users className="h-3.5 w-3.5" />
                            {AUDIENCE_LABELS[announcement.audience] ?? announcement.audience}
                          </span>
                          <span className="flex items-center gap-1">
                            <Eye className="h-3.5 w-3.5" />
                            {announcement.seenCount} seen · {announcement.dismissedCount} closed
                          </span>
                          {announcement.imageUrl ? (
                            <span className="flex items-center gap-1">
                              <ImageIcon className="h-3.5 w-3.5" /> Image
                            </span>
                          ) : announcement.videoUrl ? (
                            <span className="flex items-center gap-1">
                              <Video className="h-3.5 w-3.5" /> Video
                            </span>
                          ) : null}
                          {(announcement.startsAt || announcement.endsAt) && (
                            <span>
                              {announcement.startsAt ? formatDate(announcement.startsAt) : "Now"} →{" "}
                              {announcement.endsAt ? formatDate(announcement.endsAt) : "until turned off"}
                            </span>
                          )}
                          <span>
                            Created {formatDate(announcement.createdAt)}
                            {announcement.createdByName ? ` by ${announcement.createdByName}` : ""}
                          </span>
                          {announcement.ctaLabel && <span>Button: {announcement.ctaLabel}</span>}
                          {announcement.hideAfterDismiss && <span>Stays hidden once closed</span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="flex items-center gap-2 text-xs text-muted-foreground">
                          {announcement.isActive ? "On" : "Off"}
                          <Switch
                            checked={announcement.isActive}
                            disabled={toggleMutation.isPending}
                            onCheckedChange={() => toggleMutation.mutate(announcement)}
                          />
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-muted-foreground hover:text-foreground"
                          title="Edit announcement"
                          aria-label={`Edit announcement ${announcement.title}`}
                          onClick={() => startEditing(announcement)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-muted-foreground hover:text-destructive"
                          title="Delete announcement"
                          aria-label={`Delete announcement ${announcement.title}`}
                          disabled={deleteMutation.isPending}
                          onClick={() => deleteMutation.mutate(announcement.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
