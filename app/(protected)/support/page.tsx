"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LifeBuoy, Loader2, MessageCircle, MessageSquare, Plus, Send } from "lucide-react";
import { api, getApiError } from "@/lib/api";
import { formatDate } from "@/lib/utils";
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
import { useAuth } from "@/providers/auth-provider";
import { canManageSupport } from "@/lib/roles";

const CATEGORIES = [
  { value: "TRANSACTION", label: "A purchase or transaction" },
  { value: "WALLET", label: "Wallet & funding" },
  { value: "ACCOUNT", label: "Account & login" },
  { value: "AIRTIME", label: "Airtime" },
  { value: "DATA", label: "Data bundles" },
  { value: "CABLE", label: "Cable TV" },
  { value: "ELECTRICITY", label: "Electricity" },
  { value: "EDUCATION", label: "Education (WAEC)" },
  { value: "INSURANCE", label: "Insurance" },
  { value: "OTHER", label: "Something else" },
];

const CATEGORY_LABELS: Record<string, string> = Object.fromEntries(
  CATEGORIES.map((c) => [c.value, c.label]),
);

type StatusVariant = "info" | "warning" | "success" | "secondary" | "outline";

const STATUS_STYLES: Record<string, { label: string; variant: StatusVariant }> = {
  OPEN: { label: "Open", variant: "info" },
  IN_PROGRESS: { label: "In progress", variant: "warning" },
  WAITING_FOR_USER: { label: "Waiting for you", variant: "warning" },
  RESOLVED: { label: "Resolved", variant: "success" },
  CLOSED: { label: "Closed", variant: "secondary" },
};

const TEXTAREA_CLASS =
  "flex w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm shadow-sm transition-all placeholder:text-muted-foreground/70 hover:border-input/80 focus-visible:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25";

interface Ticket {
  id: string;
  ticketNumber: string;
  subject: string;
  category: string;
  status: string;
  priority: string;
  lastMessageAt: string;
  createdAt: string;
  messageCount: number;
}

interface TicketMessage {
  id: string;
  authorRole: "CUSTOMER" | "SUPPORT";
  body: string;
  createdAt: string;
}

interface TicketThread {
  ticket: Ticket;
  messages: TicketMessage[];
}

function statusBadge(status: string) {
  const style = STATUS_STYLES[status] ?? { label: status, variant: "secondary" as StatusVariant };
  return <Badge variant={style.variant}>{style.label}</Badge>;
}

export default function SupportPage() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const managesSupport = canManageSupport(user);

  // Support staff and admins work from the support desk, not the customer page.
  useEffect(() => {
    if (!authLoading && managesSupport) router.replace("/admin/support");
  }, [authLoading, managesSupport, router]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [newOpen, setNewOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("TRANSACTION");
  const [message, setMessage] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [whatsappOpen, setWhatsappOpen] = useState(false);
  const [whatsappCategory, setWhatsappCategory] = useState("TRANSACTION");
  const [whatsappMessage, setWhatsappMessage] = useState("");
  const [whatsappResult, setWhatsappResult] = useState<{
    delivered: boolean;
    link: string;
    line: { id: string; label: string; number: string };
  } | null>(null);

  const { data: tickets, isLoading } = useQuery({
    queryKey: ["support", "tickets", statusFilter],
    queryFn: async () => {
      const { data } = await api.get(
        `/support/tickets${statusFilter === "ALL" ? "" : `?status=${statusFilter}`}`,
      );
      return data.data as Ticket[];
    },
  });

  const { data: contact } = useQuery({
    queryKey: ["support", "contact"],
    queryFn: async () => {
      const { data } = await api.get("/support/contact");
      return data.data as {
        whatsappNumber: string | null;
        whatsappNumbers: { id: string; label: string; number: string }[];
        directDelivery: boolean;
      };
    },
  });

  const { data: thread, isLoading: threadLoading } = useQuery({
    queryKey: ["support", "ticket", activeId],
    enabled: !!activeId,
    queryFn: async () => {
      const { data } = await api.get(`/support/tickets/${activeId}`);
      return data.data as TicketThread;
    },
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["support"] });

  const createMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post("/support/tickets", {
        subject: subject.trim(),
        message: message.trim(),
        category,
      });
      return data.data as TicketThread;
    },
    onSuccess: (created) => {
      setNewOpen(false);
      setSubject("");
      setMessage("");
      setCategory("TRANSACTION");
      setActiveId(created.ticket.id);
      invalidate();
      toast({ title: "Request sent", description: "Our support team will reply in this thread." });
    },
    onError: (error) =>
      toast({ title: "Couldn't send request", description: getApiError(error), variant: "destructive" }),
  });

  const replyMutation = useMutation({
    mutationFn: async () => {
      await api.post(`/support/tickets/${activeId}/messages`, { message: reply.trim() });
    },
    onSuccess: () => {
      setReply("");
      invalidate();
    },
    onError: (error) =>
      toast({ title: "Couldn't send reply", description: getApiError(error), variant: "destructive" }),
  });

  const closeMutation = useMutation({
    mutationFn: async () => {
      await api.post(`/support/tickets/${activeId}/close`);
    },
    onSuccess: () => {
      invalidate();
      toast({ title: "Request closed" });
    },
    onError: (error) =>
      toast({ title: "Couldn't close request", description: getApiError(error), variant: "destructive" }),
  });

  const canSubmit = subject.trim().length >= 5 && message.trim().length >= 10;

  const whatsappLines = contact?.whatsappNumbers ?? [];
  const whatsappBody = whatsappMessage.trim();

  const whatsappMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post("/support/whatsapp", {
        category: whatsappCategory,
        message: whatsappBody,
      });
      return data.data as {
        delivered: boolean;
        link: string;
        line: { id: string; label: string; number: string };
      };
    },
    onSuccess: (result) => {
      setWhatsappResult(result);
      if (result.delivered) {
        setWhatsappOpen(false);
        setWhatsappMessage("");
        setWhatsappResult(null);
        toast({
          title: "Sent on WhatsApp",
          description: "Our support team has your request and will reply in WhatsApp.",
        });
      }
    },
    onError: (error) =>
      toast({
        title: "Couldn't send on WhatsApp",
        description: getApiError(error),
        variant: "destructive",
      }),
  });
  const openTicket = thread?.ticket;
  const isClosed = openTicket?.status === "CLOSED";

  if (managesSupport) return null;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <LifeBuoy className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Support</h1>
            <p className="text-sm text-muted-foreground">
              Send us a request and follow the reply in one place
            </p>
          </div>
        </div>
        <Button onClick={() => setNewOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          New request
        </Button>
      </div>

      {whatsappLines.length > 0 && (
        <Card className="border-[#25D366]/40 bg-[#25D366]/[0.06]">
          <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#25D366]/20 text-[#128C7E]">
              <MessageCircle className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold">Chat with us on WhatsApp</p>
                <Badge variant="success">Faster replies</Badge>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                We reply faster on WhatsApp. Describe what went wrong and we&apos;ll send it to the
                line that can answer fastest.
              </p>
            </div>
            <Button
              className="w-full bg-[#25D366] text-white shadow-sm shadow-[#25D366]/30 hover:bg-[#20bd5a] sm:w-auto"
              onClick={() => {
                setWhatsappResult(null);
                setWhatsappOpen(true);
              }}
            >
              <MessageCircle className="mr-2 h-4 w-4" />
              WhatsApp support
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">My requests</CardTitle>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All requests</SelectItem>
              <SelectItem value="OPEN">Open</SelectItem>
              <SelectItem value="IN_PROGRESS">In progress</SelectItem>
              <SelectItem value="WAITING_FOR_USER">Waiting for you</SelectItem>
              <SelectItem value="RESOLVED">Resolved</SelectItem>
              <SelectItem value="CLOSED">Closed</SelectItem>
            </SelectContent>
          </Select>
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
              <p className="mt-4 font-medium">No requests yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Open one and our team will pick it up.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {tickets.map((ticket) => (
                <button
                  key={ticket.id}
                  type="button"
                  onClick={() => setActiveId(ticket.id)}
                  className="w-full rounded-xl border border-border/60 p-4 text-left transition-colors hover:bg-muted/40"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="text-sm font-semibold">{ticket.subject}</p>
                    {statusBadge(ticket.status)}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span>{ticket.ticketNumber}</span>
                    <span>{CATEGORY_LABELS[ticket.category] ?? ticket.category}</span>
                    <span className="flex items-center gap-1">
                      <MessageSquare className="h-3.5 w-3.5" />
                      {ticket.messageCount}
                    </span>
                    <span>Updated {formatDate(ticket.lastMessageAt)}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* New request */}
      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>New support request</DialogTitle>
            <DialogDescription>
              Tell us what went wrong. Include any reference number you have.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="subject">Subject</Label>
              <Input
                id="subject"
                maxLength={160}
                placeholder="e.g. Data bundle not delivered"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                At least 5 characters. You have typed {subject.trim().length}.
              </p>
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="message">What happened?</Label>
              <textarea
                id="message"
                rows={4}
                maxLength={4000}
                placeholder="The more detail you give, the faster we can help."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className={TEXTAREA_CLASS}
              />
              <p className="text-xs text-muted-foreground">
                At least 10 characters. You have typed {message.trim().length}. {message.length}/4000
              </p>
            </div>
            <Button
              className="w-full"
              disabled={!canSubmit || createMutation.isPending}
              onClick={() => createMutation.mutate()}
            >
              {createMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Send className="mr-2 h-4 w-4" />
              )}
              Send request
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* WhatsApp hand-off */}
      <Dialog
        open={whatsappOpen}
        onOpenChange={(open) => {
          setWhatsappOpen(open);
          if (!open) setWhatsappResult(null);
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>WhatsApp support</DialogTitle>
            <DialogDescription>
              We reply faster on WhatsApp. Tell us about the dispute and we&apos;ll send it to the
              line that can answer fastest.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={whatsappCategory} onValueChange={setWhatsappCategory}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="whatsapp-message">What happened?</Label>
              <textarea
                id="whatsapp-message"
                rows={4}
                maxLength={2000}
                placeholder="Describe the dispute. Include your phone number or transaction reference if you have one."
                value={whatsappMessage}
                onChange={(e) => setWhatsappMessage(e.target.value)}
                className={TEXTAREA_CLASS}
              />
              <p className="text-xs text-muted-foreground">
                At least 10 characters. You have typed {whatsappBody.length}. {whatsappMessage.length}/2000 · We route this to an available WhatsApp line
              </p>
            </div>

            {whatsappResult ? (
              whatsappResult.delivered ? (
                <p className="rounded-xl bg-[#25D366]/10 p-3 text-sm">
                  Your request was sent to +{whatsappResult.line.number}. Reply there and our team
                  takes it from here.
                </p>
              ) : (
                <div className="space-y-2">
                  <Button asChild className="w-full bg-[#25D366] text-white hover:bg-[#20bd5a]">
                    <a href={whatsappResult.link} target="_blank" rel="noopener noreferrer">
                      <MessageCircle className="mr-2 h-4 w-4" />
                      Continue in WhatsApp
                    </a>
                  </Button>
                  <p className="text-center text-xs text-muted-foreground">
                    Your message is written for +{whatsappResult.line.number} — press send in
                    WhatsApp to reach us.
                  </p>
                </div>
              )
            ) : (
              <>
                <Button
                  className="w-full bg-[#25D366] text-white hover:bg-[#20bd5a]"
                  disabled={whatsappBody.length < 10 || whatsappMutation.isPending}
                  onClick={() => whatsappMutation.mutate()}
                >
                  {whatsappMutation.isPending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <MessageCircle className="mr-2 h-4 w-4" />
                  )}
                  Send on WhatsApp
                </Button>
                <p className="text-center text-xs text-muted-foreground">
                  {contact?.directDelivery
                    ? "Your details go straight to our support team on WhatsApp."
                    : "WhatsApp opens with your message ready — press send there to reach us."}
                </p>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Conversation */}
      <Dialog open={!!activeId} onOpenChange={(open) => !open && setActiveId(null)}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="pr-6">{openTicket?.subject ?? "Support request"}</DialogTitle>
            <DialogDescription className="flex flex-wrap items-center gap-2">
              {openTicket ? (
                <>
                  <span>{openTicket.ticketNumber}</span>
                  <span>·</span>
                  <span>{CATEGORY_LABELS[openTicket.category] ?? openTicket.category}</span>
                  <span>·</span>
                  {statusBadge(openTicket.status)}
                </>
              ) : (
                "Loading…"
              )}
            </DialogDescription>
          </DialogHeader>

          {threadLoading || !thread ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="space-y-3">
              {thread.messages.map((entry) => {
                const mine = entry.authorRole === "CUSTOMER";
                return (
                  <div
                    key={entry.id}
                    className={`flex ${mine ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                        mine
                          ? "bg-primary text-primary-foreground"
                          : "border border-border/60 bg-muted/50"
                      }`}
                    >
                      <p className="text-xs font-semibold opacity-80">
                        {mine ? "You" : "Support"} · {formatDate(entry.createdAt)}
                      </p>
                      <p className="mt-1 whitespace-pre-line text-sm">{entry.body}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {openTicket && (
            <div className="space-y-3 border-t border-border/60 pt-4">
              {isClosed ? (
                <p className="text-sm text-muted-foreground">
                  This request is closed. Start a new request if you still need help.
                </p>
              ) : (
                <>
                  <textarea
                    rows={3}
                    maxLength={4000}
                    placeholder="Add a reply…"
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    className={TEXTAREA_CLASS}
                  />
                  <div className="space-y-2">
                    {!reply.trim() && (
                      <p className="text-xs text-muted-foreground">
                        Type a reply to turn on the Reply button.
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      disabled={!reply.trim() || replyMutation.isPending}
                      onClick={() => replyMutation.mutate()}
                    >
                      {replyMutation.isPending ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="mr-2 h-4 w-4" />
                      )}
                      Reply
                    </Button>
                    <Button
                      variant="outline"
                      disabled={closeMutation.isPending}
                      onClick={() => closeMutation.mutate()}
                    >
                      Close request
                    </Button>
                  </div>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
