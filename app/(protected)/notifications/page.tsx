"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, Loader2, CheckCheck } from "lucide-react";
import { api, getApiError } from "@/lib/api";
import { toast } from "@/components/ui/use-toast";
import { formatDate } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function NotificationsPage() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["notifications"],
    queryFn: async () => {
      const { data } = await api.get("/notifications");
      return data;
    },
  });

  const markAllMutation = useMutation({
    mutationFn: async () => {
      await api.post("/notifications/read-all");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      toast({ title: "All notifications marked as read", variant: "success" });
    },
    onError: (error) => {
      toast({ title: "Couldn't mark notifications as read", description: getApiError(error), variant: "destructive" });
    },
  });

  const markOneMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.post(`/notifications/${id}/read`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (error) => {
      toast({ title: "Couldn't mark notification as read", description: getApiError(error), variant: "destructive" });
    },
  });

  const notifications = (data?.data ?? []) as Record<string, unknown>[];
  const unread = (data?.meta?.unread ?? 0) as number;

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Bell className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
            <p className="text-sm text-muted-foreground">
              {unread > 0 ? `${unread} unread` : "You're all caught up"}
            </p>
          </div>
        </div>
        {unread > 0 && (
          <Button variant="outline" size="sm" onClick={() => markAllMutation.mutate()} disabled={markAllMutation.isPending}>
            <CheckCheck className="mr-2 h-4 w-4" />
            Mark all read
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-2">
          {isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : !notifications.length ? (
            <p className="py-12 text-center text-muted-foreground">No notifications yet</p>
          ) : (
            <div className="space-y-1">
              {notifications.map((n) => (
                <button
                  key={n.id as string}
                  type="button"
                  onClick={() => {
                    if (!n.readAt) markOneMutation.mutate(n.id as string);
                  }}
                  className={`w-full rounded-xl p-4 text-left transition-colors ${
                    n.readAt ? "hover:bg-muted/50" : "bg-accent hover:bg-accent/70"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className={`text-sm ${n.readAt ? "font-normal text-muted-foreground" : "font-semibold"}`}>
                        {n.title as string}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">{n.body as string}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{formatDate(n.createdAt as string)}</p>
                    </div>
                    {!n.readAt && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" />}
                  </div>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
