"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Users, Loader2, ChevronLeft, ChevronRight, Search, UserCheck, UserX, History, Shield } from "lucide-react";
import { api, getApiError } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/use-toast";
import { useAuth } from "@/providers/auth-provider";
import { ROLE_LABELS, userRoles, type Role } from "@/lib/roles";

const ROLE_OPTIONS: Role[] = ["CUSTOMER", "SUPPORT", "FINANCE", "ADMIN", "SUPER_ADMIN"];

function statusVariant(status: string) {
  switch (status) {
    case "ACTIVE": return "success" as const;
    case "SUSPENDED": return "destructive" as const;
    case "PENDING_VERIFICATION": return "warning" as const;
    default: return "secondary" as const;
  }
}

export default function AdminUsersPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [historyUser, setHistoryUser] = useState<{ id: string; name: string } | null>(null);
  const [rolesUser, setRolesUser] = useState<{ id: string; name: string } | null>(null);
  const [draftRoles, setDraftRoles] = useState<string[]>([]);
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuth();
  // Only a super admin may grant admin roles, so other admins never see them.
  const canGrantAdminRoles = userRoles(currentUser).includes("SUPER_ADMIN");

  // CUSTOMER means "no staff access", so it never sits beside a staff role.
  function toggleDraftRole(role: string) {
    setDraftRoles((current) => {
      if (role === "CUSTOMER") return ["CUSTOMER"];
      const next = current.filter((item) => item !== "CUSTOMER");
      return next.includes(role) ? next.filter((item) => item !== role) : [...next, role];
    });
  }
  const limit = 20;

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "users", page, search],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (search) params.set("search", search);
      const { data } = await api.get(`/admin/users?${params}`);
      return data;
    },
  });

  const suspendMutation = useMutation({
    mutationFn: async (userId: string) => {
      await api.post(`/admin/users/${userId}/suspend`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      toast({ title: "User suspended" });
    },
    onError: (error) => {
      toast({ title: "Failed", description: getApiError(error), variant: "destructive" });
    },
  });

  const activateMutation = useMutation({
    mutationFn: async (userId: string) => {
      await api.post(`/admin/users/${userId}/activate`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      toast({ title: "User activated" });
    },
    onError: (error) => {
      toast({ title: "Failed", description: getApiError(error), variant: "destructive" });
    },
  });

  const roleMutation = useMutation({
    mutationFn: async ({ userId, roles }: { userId: string; roles: string[] }) => {
      await api.patch(`/admin/users/${userId}/role`, { roles });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      toast({
        title: "User roles updated",
        description: "The user has been signed out everywhere. They must sign in again before the new permissions apply.",
      });
    },
    onError: (error) => {
      toast({ title: "Failed", description: getApiError(error), variant: "destructive" });
    },
  });

  const { data: history, isLoading: historyLoading } = useQuery({
    queryKey: ["admin", "users", historyUser?.id, "role-history"],
    enabled: !!historyUser,
    queryFn: async () => {
      const { data } = await api.get(`/admin/users/${historyUser!.id}/role-history`);
      return (data.data ?? []) as Array<{
        id: string;
        changedByEmail: string;
        previousRole: string;
        newRole: string;
        createdAt: string;
      }>;
    },
  });

  const users = data?.data ?? [];
  const meta = data?.meta;

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setSearch(searchInput);
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Users className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Manage Users</h1>
      </div>

      <form onSubmit={handleSearch} className="flex gap-2 max-w-md">
        <Input placeholder="Search by name or email..." value={searchInput} onChange={(e) => setSearchInput(e.target.value)} className="flex-1" />
        <Button type="submit" size="icon" variant="outline" aria-label="Search"><Search className="h-4 w-4" /></Button>
      </form>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : users.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">No users found</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Roles</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u: Record<string, unknown>) => {
                  const rowRoles: string[] =
                    Array.isArray(u.roles) && (u.roles as string[]).length
                      ? (u.roles as string[])
                      : [u.role as string];
                  const isSelf = (u.id as string) === currentUser?.id;
                  const name = `${u.firstName as string} ${u.lastName as string}`;
                  return (
                  <TableRow key={u.id as string}>
                    <TableCell className="font-medium">
                      {u.firstName as string} {u.lastName as string}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{u.email as string}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1">
                        {rowRoles.map((role) => (
                          <Badge
                            key={role}
                            variant={role === "CUSTOMER" ? "secondary" : "info"}
                          >
                            {ROLE_LABELS[role as Role] ?? role}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell><Badge variant={statusVariant(u.status as string)}>{u.status as string}</Badge></TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(u.createdAt as string)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={isSelf}
                          onClick={() => {
                            setRolesUser({ id: u.id as string, name });
                            setDraftRoles(rowRoles);
                          }}
                        >
                          <Shield className="mr-1 h-3 w-3" /> Roles
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setHistoryUser({ id: u.id as string, name })}
                        >
                          <History className="mr-1 h-3 w-3" /> History
                        </Button>
                        {(u.status as string) === "ACTIVE" ? (
                          <Button size="sm" variant="destructive" onClick={() => suspendMutation.mutate(u.id as string)} disabled={suspendMutation.isPending}>
                            <UserX className="mr-1 h-3 w-3" /> Suspend
                          </Button>
                        ) : (
                          <Button size="sm" variant="outline" onClick={() => activateMutation.mutate(u.id as string)} disabled={activateMutation.isPending}>
                            <UserCheck className="mr-1 h-3 w-3" /> Activate
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {meta && meta.total > limit && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {(page - 1) * limit + 1}–{Math.min(page * limit, meta.total)} of {meta.total}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              <ChevronLeft className="h-4 w-4" /> Previous
            </Button>
            <Button variant="outline" size="sm" disabled={!meta.hasNext} onClick={() => setPage(page + 1)}>
              Next <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      <Dialog open={!!rolesUser} onOpenChange={(open) => { if (!open) setRolesUser(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Roles — {rolesUser?.name}</DialogTitle>
            <DialogDescription>
              Pick every role this person should hold. Saving signs them out everywhere, so the new
              roles apply at once.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap gap-2">
            {ROLE_OPTIONS.filter(
              (role) => canGrantAdminRoles || (role !== "ADMIN" && role !== "SUPER_ADMIN"),
            ).map((role) => {
              const active = draftRoles.includes(role);
              return (
                <Button
                  key={role}
                  type="button"
                  size="sm"
                  variant={active ? "default" : "outline"}
                  onClick={() => toggleDraftRole(role)}
                >
                  {active ? "✓ " : ""}
                  {ROLE_LABELS[role]}
                </Button>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">
            Customer means no staff access. Picking a staff role removes Customer.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRolesUser(null)}>
              Cancel
            </Button>
            <Button
              disabled={!draftRoles.length || roleMutation.isPending}
              onClick={() => {
                if (!rolesUser) return;
                roleMutation.mutate(
                  { userId: rolesUser.id, roles: draftRoles },
                  { onSuccess: () => setRolesUser(null) },
                );
              }}
            >
              Save roles
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!historyUser} onOpenChange={(open) => { if (!open) setHistoryUser(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Role history — {historyUser?.name}</DialogTitle>
            <DialogDescription>Who changed this user&apos;s role, and when.</DialogDescription>
          </DialogHeader>
          <div className="max-h-80 space-y-3 overflow-y-auto">
            {historyLoading ? (
              <div className="flex justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : !history || history.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No role changes recorded yet.</p>
            ) : (
              history.map((entry) => (
                <div key={entry.id} className="rounded-lg border p-3 text-sm">
                  <div className="flex items-center gap-2 font-medium">
                    <span>{entry.previousRole}</span>
                    <span className="text-muted-foreground">→</span>
                    <span>{entry.newRole}</span>
                  </div>
                  <p className="mt-1 text-muted-foreground">By {entry.changedByEmail}</p>
                  <p className="text-xs text-muted-foreground">{formatDate(entry.createdAt)}</p>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
