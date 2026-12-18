"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  LifeBuoy,
  Loader2,
  MessageCircle,
  MessageSquare,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  Trash2,
  Wallet,
} from "lucide-react";
import { api, getApiError } from "@/lib/api";
import { useAuth } from "@/providers/auth-provider";
import { hasAnyRole } from "@/lib/roles";
import { formatDate, formatNaira } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/use-toast";

const CATEGORY_LABELS: Record<string, string> = {
  TRANSACTION: "Transaction",
  WALLET: "Wallet & funding",
  ACCOUNT: "Account & login",
  AIRTIME: "Airtime",
  DATA: "Data",
  CABLE: "Cable TV",
  ELECTRICITY: "Electricity",
  EDUCATION: "Education",
  INSURANCE: "Insurance",
  OTHER: "Other",
};

const STATUSES = [
  { value: "OPEN", label: "Open" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "WAITING_FOR_USER", label: "Waiting for customer" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "CLOSED", label: "Closed" },
];

type StatusVariant = "info" | "warning" | "success" | "secondary" | "outline";

const STATUS_VARIANTS: Record<string, StatusVariant> = {
  OPEN: "info",
  IN_PROGRESS: "warning",
  WAITING_FOR_USER: "warning",
  RESOLVED: "success",
  CLOSED: "secondary",
};

const TEXTAREA_CLASS =
  "flex w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm shadow-sm transition-all placeholder:text-muted-foreground/70 hover:border-input/80 focus-visible:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25";

interface AdminTicket {
  id: string;
  ticketNumber: string;
  subject: string;
  category: string;
  status: string;
  priority: string;
  userId: string;
  lastMessageAt: string;
  createdAt: string;
  messageCount: number;
  customerName: string | null;
  customerEmail: string | null;
  customerPhone: string | null;
}

interface TicketMessage {
  id: string;
  authorRole: "CUSTOMER" | "SUPPORT";
  body: string;
  createdAt: string;
}

interface AdminThread {
  ticket: AdminTicket;
  messages: TicketMessage[];
  customer: { id: string; name: string; email: string; phone: string } | null;
}

interface CustomerSnapshot {
  customer: {
    id: string;
    name: string;
    email: string;
    phone: string;
    status: string;
    joinedAt: string;
    walletBalance: number | null;
  } | null;
  stats: {
    totalCount: number;
    successCount: number;
    pendingCount: number;
    failedCount: number;
    monthCount: number;
    totalSpendKobo: number;
  } | null;
  transactions: {
    id: string;
    internalReference: string;
    serviceType: string;
    status: string;
    amount: number;
    totalAmount: number;
    createdAt: string;
  }[];
}

interface SupportTransactionDetail {
  id: string;
  internalReference: string;
  serviceType: string;
  status: string;
  amount: number;
  fee: number;
  discount: number;
  totalAmount: number;
  providerId: string | null;
  providerReference: string | null;
  failureReason: string | null;
  requestPayload: Record<string, unknown> | null;
  responsePayload: Record<string, unknown> | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  customer: { id: string; name: string; email: string; phone: string } | null;
  canReconcile: boolean;
  reconciliation: {
    id: string;
    previousStatus: string;
    providerStatus: string | null;
    actionTaken: string;
    metadata: Record<string, unknown> | null;
    createdAt: string;
  }[];
}

/** Plain words for what the provider check did. */
const RECONCILE_LABELS: Record<string, string> = {
  confirmed: "The provider says it went through. Status is now SUCCESS.",
  refunded: "The provider says it failed. The customer was refunded.",
  "already-refunded": "The provider says it failed. It was already refunded.",
  "failed-no-refund": "The provider says it failed. Nothing was refunded.",
  "refund-failed": "It failed, but the refund did not go through. Tell an admin.",
  "still-unresolved": "The provider has no clear answer yet. Try again later.",
  "already-resolved": "Another process already resolved this transaction.",
};

interface CustomerSearchResult {
  id: string;
  name: string;
  email: string;
  phone: string;
  username: string | null;
  status: string;
  joinedAt: string;
  walletBalance: number | null;
}

interface SupportLine {
  id: string;
  label: string;
  number: string;
  active: boolean;
}

interface SupportLineRow {
  id?: string;
  label: string;
  number: string;
  active: boolean;
}

interface SupportSettings {
  whatsappNumber: string | null;
  whatsappNumbers: { id: string; label: string; number: string }[];
  directDelivery: boolean;
  lines: SupportLine[];
  todayCounts: Record<string, number>;
}

interface PendingFundingPayment {
  id: string;
  userId: string;
  customerName: string | null;
  customerEmail: string | null;
  reference: string;
  amount: number;
  status: string;
  gatewayReference: string | null;
  dynamic: boolean;
  createdAt: string;
  lastRequeryAt: string | null;
  lastRequeryStatus: string | null;
  requeryAttempts: number;
}

interface FundingRequeryResult {
  status: string;
  reference: string;
  providerStatus: string | null;
  amountPaidKobo?: number;
  message: string;
  at: string;
}

interface PendingFundingSummary {
  checked: number;
  credited: number;
  stillPending: number;
  failed: number;
  errors: number;
}

interface UserFundingSummary {
  accountsChecked: number;
  transactionsSeen: number;
  credited: number;
  alreadyCredited: number;
  pendingChecked: number;
  stillPending: number;
  held: number;
  errors: string[];
}

/** Plain words for the result of a Monnify wallet funding check. */
const FUNDING_REQUERY_LABELS: Record<string, string> = {
  credited: "Monnify confirms the money arrived. The wallet is credited.",
  "already-completed": "This payment was already credited.",
  "still-pending": "Monnify has not received the money yet. Try again later.",
  failed: "Monnify shows this payment as failed, or the credit is on hold.",
  "no-transaction": "Monnify has no record of this transaction yet.",
  "not-monnify": "This payment was not made with Monnify.",
};

/** Who the customer is, their wallet and their latest transactions. Read-only. */
function CustomerActivity({
  snapshot,
  loading,
  onSelectTransaction,
  onCheckFunding,
  checkingFunding,
}: {
  snapshot?: CustomerSnapshot;
  loading: boolean;
  onSelectTransaction?: (id: string) => void;
  onCheckFunding?: () => void;
  checkingFunding?: boolean;
}) {
  return (
    <div className="rounded-xl border border-border/60 bg-muted/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Wallet className="h-4 w-4 text-primary" />
          Customer activity
        </p>
        {snapshot?.customer ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground">
              Balance{" "}
              <span className="font-semibold text-foreground">
                {formatNaira(snapshot.customer.walletBalance ?? 0)}
              </span>
            </span>
            {onCheckFunding ? (
              <Button
                size="sm"
                variant="outline"
                disabled={checkingFunding}
                onClick={onCheckFunding}
              >
                {checkingFunding ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="mr-2 h-4 w-4" />
                )}
                Check wallet funding
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {loading ? (
        <div className="flex justify-center py-4">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : !snapshot?.customer ? (
        <p className="mt-2 text-sm text-muted-foreground">No customer record found.</p>
      ) : (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground">
            <span>Status: {snapshot.customer.status}</span>
            <span>Joined {formatDate(snapshot.customer.joinedAt)}</span>
            {snapshot.stats ? (
              <span>
                {snapshot.stats.totalCount} transactions · {snapshot.stats.successCount} successful ·{" "}
                {snapshot.stats.failedCount} failed · spent {formatNaira(snapshot.stats.totalSpendKobo)}
              </span>
            ) : null}
          </div>

          {!snapshot.transactions.length ? (
            <p className="text-sm text-muted-foreground">No transactions yet.</p>
          ) : (
            <div className="space-y-1.5">
              {snapshot.transactions.map((tx) => (
                <button
                  key={tx.id}
                  type="button"
                  title="Open this transaction"
                  onClick={() => onSelectTransaction?.(tx.id)}
                  className="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg bg-background px-3 py-2 text-left text-sm transition-colors hover:bg-muted"
                >
                  <div className="min-w-0">
                    <p className="font-medium">
                      {tx.serviceType.replace(/_/g, " ")}{" "}
                      <span className="text-xs text-muted-foreground">{tx.internalReference}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">{formatDate(tx.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold">{formatNaira(tx.totalAmount)}</span>
                    <Badge
                      variant={
                        tx.status === "SUCCESS"
                          ? "success"
                          : tx.status === "FAILED"
                            ? "destructive"
                            : "warning"
                      }
                    >
                      {tx.status}
                    </Badge>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function AdminSupportPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  // Only admins see the WhatsApp lines card; support staff never do.
  const isAdmin = hasAnyRole(user, ["ADMIN", "SUPER_ADMIN"]);
  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [customerQuery, setCustomerQuery] = useState("");
  const [lookupTerm, setLookupTerm] = useState("");
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [txId, setTxId] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [lines, setLines] = useState<SupportLineRow[]>([
    { label: "Support", number: "", active: true },
  ]);
  const [linesSeeded, setLinesSeeded] = useState(false);

  const { data: tickets, isLoading } = useQuery({
    queryKey: ["admin", "support", status, search],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (status !== "ALL") params.set("status", status);
      if (search.trim()) params.set("search", search.trim());
      const query = params.toString();
      const { data } = await api.get(`/admin/support/tickets${query ? `?${query}` : ""}`);
      return data.data as AdminTicket[];
    },
  });

  const { data: thread, isLoading: threadLoading } = useQuery({
    queryKey: ["admin", "support", "ticket", activeId],
    enabled: !!activeId,
    queryFn: async () => {
      const { data } = await api.get(`/admin/support/tickets/${activeId}`);
      return data.data as AdminThread;
    },
  });

  // The customer behind the ticket: who they are, their wallet and their
  // latest transactions. Support staff have no access to the admin user pages.
  const { data: snapshot, isLoading: snapshotLoading } = useQuery({
    queryKey: ["admin", "support", "customer", activeId],
    enabled: !!activeId,
    queryFn: async () => {
      const { data } = await api.get(`/admin/support/tickets/${activeId}/customer`);
      return data.data as CustomerSnapshot;
    },
  });

  // Find any customer by phone, email or username — a customer does not need
  // to have opened a ticket first.
  const { data: found, isFetching: searchLoading } = useQuery({
    queryKey: ["admin", "support", "customer-lookup", lookupTerm],
    enabled: lookupTerm.trim().length >= 2,
    queryFn: async () => {
      const params = new URLSearchParams({ query: lookupTerm.trim() });
      const { data } = await api.get(`/admin/support/customers?${params.toString()}`);
      return data.data as CustomerSearchResult[];
    },
  });

  const { data: lookupSnapshot, isLoading: lookupLoading } = useQuery({
    queryKey: ["admin", "support", "customer-profile", customerId],
    enabled: !!customerId,
    queryFn: async () => {
      const { data } = await api.get(`/admin/support/customers/${customerId}`);
      return data.data as CustomerSnapshot;
    },
  });

  // Pending Monnify funding payments staff can check one by one.
  const { data: pendingFunding, isLoading: pendingFundingLoading } = useQuery({
    queryKey: ["admin", "funding", "payments"],
    queryFn: async () => {
      const { data } = await api.get("/admin/funding/payments?status=OPEN&limit=20");
      return data.data as PendingFundingPayment[];
    },
  });

  const checkPaymentMutation = useMutation({
    mutationFn: async (paymentId: string) => {
      const { data } = await api.post(`/admin/funding/payments/${paymentId}/requery`);
      return data.data as FundingRequeryResult;
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "funding", "payments"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "support"] });
      toast({
        title: "Monnify checked",
        description: result.message || FUNDING_REQUERY_LABELS[result.status] || result.status,
      });
    },
    onError: (error) =>
      toast({
        title: "Couldn't check this payment",
        description: getApiError(error),
        variant: "destructive",
      }),
  });

  const checkPendingMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post("/admin/funding/payments/requery-pending");
      return data.data as PendingFundingSummary;
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "funding", "payments"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "support"] });
      toast({
        title: "Pending payments checked",
        description: `${result.checked} checked · ${result.credited} credited · ${result.stillPending} still pending${
          result.errors ? ` · ${result.errors} error(s)` : ""
        }`,
      });
    },
    onError: (error) =>
      toast({
        title: "Couldn't check pending payments",
        description: getApiError(error),
        variant: "destructive",
      }),
  });

  const checkCustomerFundingMutation = useMutation({
    mutationFn: async (userId: string) => {
      const { data } = await api.post(`/admin/funding/users/${userId}/requery`);
      return data.data as UserFundingSummary;
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "support"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "funding", "payments"] });
      const parts = [
        `${result.accountsChecked} bank account(s) checked`,
        `${result.transactionsSeen} paid transfer(s) seen`,
        `${result.credited} credited`,
      ];
      if (result.stillPending) parts.push(`${result.stillPending} still pending`);
      if (result.errors.length) parts.push(`${result.errors.length} problem(s)`);
      toast({
        title: result.credited ? "Wallet funding credited" : "Monnify checked",
        description: `${parts.join(" · ")}${result.errors.length ? ` — ${result.errors[0]}` : ""}`,
      });
    },
    onError: (error) =>
      toast({
        title: "Couldn't check wallet funding",
        description: getApiError(error),
        variant: "destructive",
      }),
  });

  // One transaction: what was sent, what the provider said, and past checks.
  const { data: txDetail, isLoading: txLoading } = useQuery({
    queryKey: ["admin", "support", "transaction", txId],
    enabled: !!txId,
    queryFn: async () => {
      const { data } = await api.get(`/admin/support/transactions/${txId}`);
      return data.data as SupportTransactionDetail;
    },
  });

  const reconcileMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post(`/admin/support/transactions/${txId}/reconcile`);
      return data.data as { action: string; transaction: SupportTransactionDetail };
    },
    onSuccess: (result) => {
      queryClient.setQueryData(["admin", "support", "transaction", txId], result.transaction);
      queryClient.invalidateQueries({ queryKey: ["admin", "support"] });
      toast({
        title: "Provider checked",
        description: RECONCILE_LABELS[result.action] ?? result.action,
      });
    },
    onError: (error) =>
      toast({
        title: "Couldn't check this transaction",
        description: getApiError(error),
        variant: "destructive",
      }),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["admin", "support"] });

  // The lines and their counters belong to admins only.
  const { data: settings } = useQuery({
    queryKey: ["admin", "support", "settings"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data } = await api.get("/admin/support-settings");
      return data.data as SupportSettings;
    },
  });

  useEffect(() => {
    if (linesSeeded || !settings) return;
    setLines(
      settings.lines.length
        ? settings.lines.map((line) => ({
            id: line.id,
            label: line.label,
            number: line.number,
            active: line.active,
          }))
        : [{ label: "Support", number: "", active: true }],
    );
    setLinesSeeded(true);
  }, [settings, linesSeeded]);

  const updateLine = (index: number, patch: Partial<SupportLineRow>) =>
    setLines((current) => current.map((line, i) => (i === index ? { ...line, ...patch } : line)));

  const saveLinesMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.patch("/admin/support-settings", {
        whatsappNumbers: lines.map((line) => ({
          id: line.id,
          label: line.label.trim(),
          number: line.number.trim(),
          active: line.active,
        })),
      });
      return data.data as SupportSettings;
    },
    onSuccess: (saved) => {
      setLines(
        saved.lines.length
          ? saved.lines.map((line) => ({ ...line }))
          : [{ label: "Support", number: "", active: true }],
      );
      queryClient.invalidateQueries({ queryKey: ["support", "contact"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "support", "settings"] });
      toast({
        title: saved.whatsappNumbers.length
          ? "WhatsApp lines saved"
          : "WhatsApp option turned off",
        description: saved.whatsappNumbers.length
          ? `${saved.whatsappNumbers.length} line${
              saved.whatsappNumbers.length > 1 ? "s" : ""
            } live — requests are routed by today's volume.`
          : "The WhatsApp option is hidden on the customer Support page.",
      });
    },
    onError: (error) =>
      toast({
        title: "Couldn't save WhatsApp lines",
        description: getApiError(error),
        variant: "destructive",
      }),
  });

  const replyMutation = useMutation({
    mutationFn: async () => {
      await api.post(`/admin/support/tickets/${activeId}/messages`, { message: reply.trim() });
    },
    onSuccess: () => {
      setReply("");
      invalidate();
    },
    onError: (error) =>
      toast({ title: "Couldn't send reply", description: getApiError(error), variant: "destructive" }),
  });

  const statusMutation = useMutation({
    mutationFn: async (next: string) => {
      await api.patch(`/admin/support/tickets/${activeId}`, { status: next });
    },
    onSuccess: () => {
      invalidate();
      toast({ title: "Status updated" });
    },
    onError: (error) =>
      toast({ title: "Couldn't update status", description: getApiError(error), variant: "destructive" }),
  });

  const ticket = thread?.ticket;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <LifeBuoy className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Support Tickets</h1>
          <p className="text-sm text-muted-foreground">
            Every customer request, newest activity first. Reply here and the customer is notified in
            the app.
          </p>
        </div>
      </div>

      {isAdmin ? (
      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2 text-base">
            <MessageCircle className="h-4 w-4 text-[#128C7E]" />
            WhatsApp support lines
            {settings?.whatsappNumbers.length ? (
              <Badge variant="success">{settings.whatsappNumbers.length} live</Badge>
            ) : null}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Customers see a “we reply faster on WhatsApp” option on the Support page. Each request
            goes to the line that has taken the fewest requests today, so volume spreads across your
            team. Remove every line to hide the option.
          </p>

          <div className="space-y-2">
            {lines.map((line, index) => (
              <div key={line.id ?? `new-${index}`} className="flex flex-wrap items-end gap-2">
                <div className="w-36 space-y-1">
                  {index === 0 && <Label className="text-xs">Label</Label>}
                  <Input
                    placeholder="Support"
                    maxLength={40}
                    value={line.label}
                    onChange={(e) => updateLine(index, { label: e.target.value })}
                  />
                </div>
                <div className="w-52 space-y-1">
                  {index === 0 && <Label className="text-xs">WhatsApp number</Label>}
                  <Input
                    placeholder="+234 801 234 5678"
                    value={line.number}
                    onChange={(e) => updateLine(index, { number: e.target.value })}
                  />
                </div>
                <Button
                  variant={line.active ? "outline" : "secondary"}
                  className="h-10"
                  onClick={() => updateLine(index, { active: !line.active })}
                >
                  {line.active ? "Active" : "Paused"}
                </Button>
                <Button
                  variant="ghost"
                  className="h-10 text-muted-foreground"
                  onClick={() => setLines((current) => current.filter((_, i) => i !== index))}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Remove
                </Button>
                {line.id && settings?.todayCounts[line.id] ? (
                  <span className="pb-3 text-xs text-muted-foreground">
                    {settings.todayCounts[line.id]} today
                  </span>
                ) : null}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              disabled={lines.length >= 10}
              onClick={() =>
                setLines((current) => [...current, { label: "", number: "", active: true }])
              }
            >
              <Plus className="mr-2 h-4 w-4" />
              Add number
            </Button>
            <Button onClick={() => saveLinesMutation.mutate()} disabled={saveLinesMutation.isPending}>
              {saveLinesMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-2 h-4 w-4" />
              )}
              Save lines
            </Button>
          </div>

          <p className="text-xs text-muted-foreground">
            {settings?.whatsappNumbers.length
              ? `Live: ${settings.whatsappNumbers.map((line) => `+${line.number}`).join(", ")}`
              : "No line set — the WhatsApp option is hidden for customers."}
          </p>
          <p className="text-xs text-muted-foreground">
            {settings?.directDelivery
              ? "WhatsApp delivery is on: each request is sent to the routed line automatically."
              : "Without WhatsApp credentials the customer presses send in WhatsApp to the routed line. Set WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID on the API to deliver automatically."}
          </p>
        </CardContent>
      </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Search className="h-4 w-4 text-primary" />
            Find a customer
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Look up any customer by phone, email or username, even when they have no ticket. You
            see their balance and recent transactions. Nothing can be changed here.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="w-72 pl-9"
                placeholder="Phone, email or username"
                value={customerQuery}
                onChange={(e) => setCustomerQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") setLookupTerm(customerQuery);
                }}
              />
            </div>
            <Button
              disabled={customerQuery.trim().length < 2 || searchLoading}
              onClick={() => setLookupTerm(customerQuery)}
            >
              {searchLoading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Search className="mr-2 h-4 w-4" />
              )}
              Search
            </Button>
          </div>

          {lookupTerm.trim().length >= 2 && !searchLoading && !found?.length ? (
            <p className="text-sm text-muted-foreground">
              No customer matches “{lookupTerm.trim()}”.
            </p>
          ) : null}

          {found?.length ? (
            <div className="space-y-2">
              {found.map((customer) => (
                <button
                  key={customer.id}
                  type="button"
                  onClick={() => setCustomerId(customer.id)}
                  className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 p-3 text-left transition-colors hover:bg-muted/40"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">
                      {customer.name}
                      {customer.username ? (
                        <span className="ml-2 text-xs font-normal text-muted-foreground">
                          @{customer.username}
                        </span>
                      ) : null}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {customer.email} · {customer.phone}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold">
                      {formatNaira(customer.walletBalance ?? 0)}
                    </span>
                    <span className="text-xs text-muted-foreground">{customer.status}</span>
                  </div>
                </button>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <RefreshCw className="h-4 w-4 text-primary" />
            Pending wallet funding (Monnify)
          </CardTitle>
          <Button
            onClick={() => checkPendingMutation.mutate()}
            disabled={checkPendingMutation.isPending}
          >
            {checkPendingMutation.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="mr-2 h-4 w-4" />
            )}
            Check all now
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            A background job asks Monnify about pending bank transfers every 5 minutes and credits
            the wallet when Monnify confirms the money arrived. Press Check to ask about one payment
            now when a customer complains. Use “Check wallet funding” on a customer to look for a
            transfer whose webhook never arrived.
          </p>
          {pendingFundingLoading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : !pendingFunding?.length ? (
            <p className="text-sm text-muted-foreground">No pending Monnify payments.</p>
          ) : (
            <div className="space-y-2">
              {pendingFunding.map((payment) => (
                <div
                  key={payment.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 p-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">
                      {formatNaira(payment.amount)}{" "}
                      <span className="font-mono text-xs font-normal text-muted-foreground">
                        {payment.reference}
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {payment.customerName ?? "Customer"}
                      {payment.customerEmail ? ` · ${payment.customerEmail}` : ""} ·{" "}
                      {formatDate(payment.createdAt)}
                      {payment.dynamic ? " · one-time account" : ""}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {payment.lastRequeryAt
                        ? `Monnify: ${payment.lastRequeryStatus ?? "checked"} at ${formatDate(payment.lastRequeryAt)}`
                        : "Not checked with Monnify yet."}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="warning">{payment.status}</Badge>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={checkPaymentMutation.isPending}
                      onClick={() => checkPaymentMutation.mutate(payment.id)}
                    >
                      Check
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">Inbox</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="w-56 pl-9"
                placeholder="Subject or ticket number"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All statuses</SelectItem>
                {STATUSES.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : !tickets?.length ? (
            <div className="flex flex-col items-center py-10 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
                <LifeBuoy className="h-5 w-5 text-muted-foreground" />
              </span>
              <p className="mt-4 font-medium">No requests match</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Customer requests appear here as soon as they are sent.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {tickets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveId(t.id)}
                  className="w-full rounded-xl border border-border/60 p-4 text-left transition-colors hover:bg-muted/40"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold">{t.subject}</p>
                        <Badge variant={STATUS_VARIANTS[t.status] ?? "secondary"}>
                          {STATUSES.find((s) => s.value === t.status)?.label ?? t.status}
                        </Badge>
                        {t.priority !== "MEDIUM" && (
                          <Badge variant="secondary">{t.priority}</Badge>
                        )}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span>{t.ticketNumber}</span>
                        <span>{CATEGORY_LABELS[t.category] ?? t.category}</span>
                        <span>
                          {t.customerName ?? "Customer"}
                          {t.customerEmail ? ` · ${t.customerEmail}` : ""}
                        </span>
                        <span className="flex items-center gap-1">
                          <MessageSquare className="h-3.5 w-3.5" />
                          {t.messageCount}
                        </span>
                        <span>Updated {formatDate(t.lastMessageAt)}</span>
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!activeId} onOpenChange={(open) => !open && setActiveId(null)}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="pr-6">{ticket?.subject ?? "Support request"}</DialogTitle>
            <DialogDescription className="flex flex-wrap items-center gap-2">
              {ticket ? (
                <>
                  <span>{ticket.ticketNumber}</span>
                  <span>·</span>
                  <span>
                    {thread?.customer?.name ?? "Customer"}
                    {thread?.customer?.email ? ` · ${thread.customer.email}` : ""}
                    {thread?.customer?.phone ? ` · ${thread.customer.phone}` : ""}
                  </span>
                </>
              ) : (
                "Loading…"
              )}
            </DialogDescription>
          </DialogHeader>

          {ticket && (
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm text-muted-foreground">Status</span>
              <Select
                value={ticket.status}
                onValueChange={(value) => statusMutation.mutate(value)}
                disabled={statusMutation.isPending}
              >
                <SelectTrigger className="w-56">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUSES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <CustomerActivity
            snapshot={snapshot}
            loading={snapshotLoading}
            onSelectTransaction={setTxId}
            onCheckFunding={() =>
              snapshot?.customer && checkCustomerFundingMutation.mutate(snapshot.customer.id)
            }
            checkingFunding={checkCustomerFundingMutation.isPending}
          />

          {threadLoading || !thread ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="space-y-3">
              {thread.messages.map((entry) => {
                const fromSupport = entry.authorRole === "SUPPORT";
                return (
                  <div
                    key={entry.id}
                    className={`flex ${fromSupport ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                        fromSupport
                          ? "bg-primary text-primary-foreground"
                          : "border border-border/60 bg-muted/50"
                      }`}
                    >
                      <p className="text-xs font-semibold opacity-80">
                        {fromSupport ? "Support" : thread.customer?.name ?? "Customer"} ·{" "}
                        {formatDate(entry.createdAt)}
                      </p>
                      <p className="mt-1 whitespace-pre-line text-sm">{entry.body}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {ticket && ticket.status !== "CLOSED" && (
            <div className="space-y-3 border-t border-border/60 pt-4">
              <textarea
                rows={3}
                maxLength={4000}
                placeholder="Write a reply to the customer…"
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                className={TEXTAREA_CLASS}
              />
              <Button
                disabled={!reply.trim() || replyMutation.isPending}
                onClick={() => replyMutation.mutate()}
              >
                {replyMutation.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Send className="mr-2 h-4 w-4" />
                )}
                Send reply
              </Button>
            </div>
          )}
          {ticket?.status === "CLOSED" && (
            <p className="border-t border-border/60 pt-4 text-sm text-muted-foreground">
              This request is closed. Set the status back to Open to reply.
            </p>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!customerId} onOpenChange={(open) => !open && setCustomerId(null)}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{lookupSnapshot?.customer?.name ?? "Customer"}</DialogTitle>
            <DialogDescription>
              {lookupSnapshot?.customer
                ? `${lookupSnapshot.customer.email} · ${lookupSnapshot.customer.phone}`
                : "Loading…"}
            </DialogDescription>
          </DialogHeader>
          <CustomerActivity
            snapshot={lookupSnapshot}
            loading={lookupLoading}
            onSelectTransaction={setTxId}
            onCheckFunding={() =>
              customerId && checkCustomerFundingMutation.mutate(customerId)
            }
            checkingFunding={checkCustomerFundingMutation.isPending}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={!!txId} onOpenChange={(open) => !open && setTxId(null)}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {txDetail ? txDetail.serviceType.replace(/_/g, " ") : "Transaction"}
            </DialogTitle>
            <DialogDescription>
              {txDetail
                ? `${txDetail.internalReference} · ${txDetail.customer?.name ?? "Customer"}`
                : "Loading…"}
            </DialogDescription>
          </DialogHeader>

          {txLoading || !txDetail ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <Badge
                  variant={
                    txDetail.status === "SUCCESS"
                      ? "success"
                      : txDetail.status === "FAILED"
                        ? "destructive"
                        : "warning"
                  }
                >
                  {txDetail.status}
                </Badge>
                <span className="text-lg font-semibold">{formatNaira(txDetail.totalAmount)}</span>
                <span className="text-xs text-muted-foreground">
                  {formatDate(txDetail.createdAt)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                <div>
                  <p className="text-xs text-muted-foreground">Amount</p>
                  <p className="font-medium">{formatNaira(txDetail.amount)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Fee</p>
                  <p className="font-medium">{formatNaira(txDetail.fee)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Discount</p>
                  <p className="font-medium">{formatNaira(txDetail.discount)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Provider</p>
                  <p className="font-medium">{txDetail.providerId ?? "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Provider reference</p>
                  <p className="break-all font-medium">{txDetail.providerReference ?? "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Completed</p>
                  <p className="font-medium">
                    {txDetail.completedAt ? formatDate(txDetail.completedAt) : "—"}
                  </p>
                </div>
              </div>

              {txDetail.failureReason ? (
                <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3">
                  <p className="text-xs font-semibold text-destructive">What went wrong</p>
                  <p className="mt-1 whitespace-pre-line text-sm">{txDetail.failureReason}</p>
                </div>
              ) : null}

              {txDetail.customer ? (
                <p className="text-xs text-muted-foreground">
                  {txDetail.customer.name} · {txDetail.customer.email} · {txDetail.customer.phone}
                </p>
              ) : null}

              {txDetail.responsePayload ? (
                <div>
                  <p className="text-xs font-semibold">Provider reply</p>
                  <pre className="mt-1 max-h-40 overflow-auto rounded-lg bg-muted/60 p-3 text-xs">
                    {JSON.stringify(txDetail.responsePayload, null, 2)}
                  </pre>
                </div>
              ) : null}

              {txDetail.requestPayload ? (
                <div>
                  <p className="text-xs font-semibold">What we sent</p>
                  <pre className="mt-1 max-h-40 overflow-auto rounded-lg bg-muted/60 p-3 text-xs">
                    {JSON.stringify(txDetail.requestPayload, null, 2)}
                  </pre>
                </div>
              ) : null}

              {txDetail.reconciliation.length ? (
                <div>
                  <p className="text-xs font-semibold">Past checks</p>
                  <div className="mt-1 space-y-1">
                    {txDetail.reconciliation.map((record) => (
                      <div
                        key={record.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2 text-xs"
                      >
                        <span className="font-medium">
                          {record.actionTaken.replace(/_/g, " ")}
                        </span>
                        <span className="text-muted-foreground">
                          {record.previousStatus} → {record.providerStatus ?? "no reply"}
                        </span>
                        <span className="text-muted-foreground">
                          {formatDate(record.createdAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {txDetail.canReconcile ? (
                <div className="space-y-2 border-t border-border/60 pt-4">
                  <Button
                    disabled={reconcileMutation.isPending}
                    onClick={() => reconcileMutation.mutate()}
                  >
                    {reconcileMutation.isPending ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <RefreshCw className="mr-2 h-4 w-4" />
                    )}
                    Check with provider
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    This asks the provider what really happened. A failed result refunds the
                    customer once.
                  </p>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  This transaction is already finished, so there is nothing to check.
                </p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
