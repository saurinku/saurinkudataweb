"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { User, Loader2, Monitor, Trash2, KeyRound, Lock } from "lucide-react";
import { api, getApiError } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import { useAuth } from "@/providers/auth-provider";
import { ROLE_LABELS, userRoles } from "@/lib/roles";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { PinInput } from "@/components/ui/pin-input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { toast } from "@/components/ui/use-toast";
import { PASSWORD_MIN_LENGTH, strongPasswordSchema } from "@/lib/password";

const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: strongPasswordSchema,
  confirmPassword: z.string(),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

type PasswordForm = z.infer<typeof passwordSchema>;

const setPinSchema = z
  .object({
    pin: z.string().regex(/^\d{4}$/, "PIN must be 4 digits"),
    confirmPin: z.string().regex(/^\d{4}$/, "PIN must be 4 digits"),
    currentPassword: z.string().min(1, "Account password is required"),
  })
  .refine((data) => data.pin === data.confirmPin, {
    message: "PINs do not match",
    path: ["confirmPin"],
  });

type SetPinForm = z.infer<typeof setPinSchema>;

const changePinSchema = z.object({
  currentPin: z.string().regex(/^\d{4}$/, "Enter your current PIN"),
  newPin: z.string().regex(/^\d{4}$/, "New PIN must be 4 digits"),
});

type ChangePinForm = z.infer<typeof changePinSchema>;

/** Turn a full User-Agent string into a short label, e.g. "Chrome on Windows". */
function deviceLabel(userAgent?: string | null): string {
  if (!userAgent) return "Unknown device";
  const ua = userAgent.trim();

  // The mobile app sends a ready label, e.g. "SaurinkuData app on Android (SM-M215F)".
  if (ua.startsWith("SaurinkuData app")) return ua;
  if (/^okhttp\//i.test(ua)) return "Mobile app on Android";

  let browser = "";
  if (/Edg\//.test(ua)) browser = "Edge";
  else if (/OPR\//.test(ua)) browser = "Opera";
  else if (/CriOS\//.test(ua)) browser = "Chrome";
  else if (/Chrome\//.test(ua)) browser = "Chrome";
  else if (/FxiOS\//.test(ua)) browser = "Firefox";
  else if (/Firefox\//.test(ua)) browser = "Firefox";
  else if (/Safari\//.test(ua)) browser = "Safari";

  let system = "";
  if (/iPhone/.test(ua)) system = "iPhone";
  else if (/iPad/.test(ua)) system = "iPad";
  else if (/Android/.test(ua)) system = "Android";
  else if (/Windows/.test(ua)) system = "Windows";
  else if (/Mac OS X/.test(ua)) system = "macOS";
  else if (/Linux/.test(ua)) system = "Linux";

  if (browser && system) return `${browser} on ${system}`;
  if (browser) return browser;
  if (system) return system;
  if (/CFNetwork|Darwin/i.test(ua)) return "Mobile app on iPhone";
  return "Unknown device";
}

/** Hide loopback addresses that only mean "this computer or emulator". */
function ipLabel(ip?: string | null): string {
  if (!ip) return "Unknown address";
  const clean = ip.startsWith("::ffff:") ? ip.slice(7) : ip;
  if (clean === "::1" || /^127\.\d+\.\d+\.\d+$/.test(clean)) return "Local network";
  return clean;
}

export default function ProfilePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PasswordForm>({
    resolver: zodResolver(passwordSchema),
  });

  const { data: sessions, isLoading: sessionsLoading } = useQuery({
    queryKey: ["auth", "sessions"],
    queryFn: async () => {
      const { data } = await api.get("/auth/sessions");
      return data.data;
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: async (data: PasswordForm) => {
      await api.post("/auth/change-password", {
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
      });
    },
    onSuccess: () => {
      reset();
      toast({ title: "Password changed", description: "Your password has been updated." });
    },
    onError: (error) => {
      toast({ title: "Failed", description: getApiError(error), variant: "destructive" });
    },
  });

  const { data: pinStatus, isLoading: pinStatusLoading } = useQuery({
    queryKey: ["users", "pin-status"],
    queryFn: async () => {
      const { data } = await api.get("/users/me/transaction-pin/status");
      return data.data.pinSet as boolean;
    },
  });

  const setPinForm = useForm<SetPinForm>({ resolver: zodResolver(setPinSchema) });
  const changePinForm = useForm<ChangePinForm>({ resolver: zodResolver(changePinSchema) });

  const setPinMutation = useMutation({
    mutationFn: async (data: SetPinForm) => {
      await api.post("/users/me/transaction-pin", {
        pin: data.pin,
        confirmPin: data.confirmPin,
        currentPassword: data.currentPassword,
      });
    },
    onSuccess: () => {
      setPinForm.reset();
      queryClient.invalidateQueries({ queryKey: ["users", "pin-status"] });
      toast({ title: "Transaction PIN set", description: "You can now make purchases." });
    },
    onError: (error) => {
      toast({ title: "Failed", description: getApiError(error), variant: "destructive" });
    },
  });

  const changePinMutation = useMutation({
    mutationFn: async (data: ChangePinForm) => {
      await api.post("/users/me/transaction-pin/change", {
        currentPin: data.currentPin,
        newPin: data.newPin,
      });
    },
    onSuccess: () => {
      changePinForm.reset();
      toast({ title: "Transaction PIN changed" });
    },
    onError: (error) => {
      toast({ title: "Failed", description: getApiError(error), variant: "destructive" });
    },
  });

  const revokeSessionMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      await api.delete(`/auth/sessions/${sessionId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["auth", "sessions"] });
      toast({ title: "Session revoked" });
    },
  });

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div className="flex items-center gap-4">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <User className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Profile</h1>
          <p className="text-sm text-muted-foreground">Manage your account settings</p>
        </div>
      </div>

      {/* User Info */}
      <Card>
        <CardHeader>
          <CardTitle>Personal Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">First Name</p>
              <p className="font-medium">{user?.firstName}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Last Name</p>
              <p className="font-medium">{user?.lastName}</p>
            </div>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Email</p>
            <p className="font-medium">{user?.email}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Roles</p>
            <div className="mt-1 flex flex-wrap gap-2">
              {userRoles(user).map((role) => (
                <Badge key={role} variant="secondary">
                  {ROLE_LABELS[role] ?? role}
                </Badge>
              ))}
            </div>
          </div>
          {(user?.username || user?.referralCode) && (
            <div>
              <p className="text-sm text-muted-foreground">Referral username</p>
              <p className="font-medium">{user.username ?? user.referralCode}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Transaction PIN */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5" />
            Transaction PIN
          </CardTitle>
        </CardHeader>
        <CardContent>
          {pinStatusLoading ? (
            <div className="flex justify-center py-4">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : pinStatus ? (
            <form onSubmit={changePinForm.handleSubmit((data) => changePinMutation.mutate(data))} className="max-w-sm space-y-4">
              <div className="space-y-2">
                <Label htmlFor="currentPin">Current PIN</Label>
                <Controller
                  control={changePinForm.control}
                  name="currentPin"
                  render={({ field }) => (
                    <PinInput
                      id="currentPin"
                      name={field.name}
                      value={field.value ?? ""}
                      onValueChange={field.onChange}
                      onBlur={field.onBlur}
                      ref={field.ref}
                      placeholder="Enter current PIN"
                    />
                  )}
                />
                {changePinForm.formState.errors.currentPin && (
                  <p className="text-sm text-destructive">{changePinForm.formState.errors.currentPin.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="newPin">New PIN</Label>
                <Controller
                  control={changePinForm.control}
                  name="newPin"
                  render={({ field }) => (
                    <PinInput
                      id="newPin"
                      name={field.name}
                      value={field.value ?? ""}
                      onValueChange={field.onChange}
                      onBlur={field.onBlur}
                      ref={field.ref}
                      placeholder="Enter new 4-digit PIN"
                    />
                  )}
                />
                {changePinForm.formState.errors.newPin && (
                  <p className="text-sm text-destructive">{changePinForm.formState.errors.newPin.message}</p>
                )}
              </div>
              <Button type="submit" disabled={changePinMutation.isPending}>
                {changePinMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Change PIN
              </Button>
            </form>
          ) : (
            <form onSubmit={setPinForm.handleSubmit((data) => setPinMutation.mutate(data))} className="max-w-sm space-y-4">
              <p className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                <Lock className="mt-0.5 h-4 w-4 shrink-0" />
                You need a 4-digit transaction PIN to make purchases. It is separate from your login password.
              </p>
              <div className="space-y-2">
                <Label htmlFor="pin">New PIN (4 digits)</Label>
                <Controller
                  control={setPinForm.control}
                  name="pin"
                  render={({ field }) => (
                    <PinInput
                      id="pin"
                      name={field.name}
                      value={field.value ?? ""}
                      onValueChange={field.onChange}
                      onBlur={field.onBlur}
                      ref={field.ref}
                      placeholder="Enter 4-digit PIN"
                    />
                  )}
                />
                {setPinForm.formState.errors.pin && (
                  <p className="text-sm text-destructive">{setPinForm.formState.errors.pin.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmPin">Confirm PIN</Label>
                <Controller
                  control={setPinForm.control}
                  name="confirmPin"
                  render={({ field }) => (
                    <PinInput
                      id="confirmPin"
                      name={field.name}
                      value={field.value ?? ""}
                      onValueChange={field.onChange}
                      onBlur={field.onBlur}
                      ref={field.ref}
                      placeholder="Repeat the PIN"
                    />
                  )}
                />
                {setPinForm.formState.errors.confirmPin && (
                  <p className="text-sm text-destructive">{setPinForm.formState.errors.confirmPin.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="pinCurrentPassword">Account Password</Label>
                <PasswordInput id="pinCurrentPassword" placeholder="Enter your account password" autoComplete="current-password" {...setPinForm.register("currentPassword")} />
                {setPinForm.formState.errors.currentPassword && (
                  <p className="text-sm text-destructive">{setPinForm.formState.errors.currentPassword.message}</p>
                )}
              </div>
              <Button type="submit" disabled={setPinMutation.isPending}>
                {setPinMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Set Transaction PIN
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card>
        <CardHeader>
          <CardTitle>Change Password</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit((data) => changePasswordMutation.mutate(data))} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="currentPassword">Current Password</Label>
              <PasswordInput id="currentPassword" placeholder="Enter your current password" autoComplete="current-password" {...register("currentPassword")} />
              {errors.currentPassword && <p className="text-sm text-destructive">{errors.currentPassword.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="newPassword">New Password</Label>
              <PasswordInput id="newPassword" placeholder={`At least ${PASSWORD_MIN_LENGTH} characters`} autoComplete="new-password" {...register("newPassword")} />
              {errors.newPassword && <p className="text-sm text-destructive">{errors.newPassword.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirm New Password</Label>
              <PasswordInput id="confirmPassword" placeholder="Repeat your new password" autoComplete="new-password" {...register("confirmPassword")} />
              {errors.confirmPassword && <p className="text-sm text-destructive">{errors.confirmPassword.message}</p>}
            </div>
            <Button type="submit" disabled={changePasswordMutation.isPending}>
              {changePasswordMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Update Password
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Sessions */}
      <Card>
        <CardHeader>
          <CardTitle>Active Sessions</CardTitle>
        </CardHeader>
        <CardContent>
          {sessionsLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : !sessions?.length ? (
            <p className="py-4 text-center text-muted-foreground">No active sessions</p>
          ) : (
            <div className="space-y-3">
              {sessions.map((session: Record<string, unknown>) => (
                <div key={session.id as string} className="flex items-center justify-between rounded-xl border border-border/60 p-4 transition-colors hover:bg-muted/40">
                  <div className="flex items-center gap-3">
                    <Monitor className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium">{deviceLabel(session.userAgent as string | null)}</p>
                      <p className="text-xs text-muted-foreground">
                        {ipLabel(session.ipAddress as string | null)} · {formatDate(session.createdAt as string)}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Revoke session on ${deviceLabel(session.userAgent as string | null)}`}
                    onClick={() => revokeSessionMutation.mutate(session.id as string)}
                    disabled={revokeSessionMutation.isPending}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
