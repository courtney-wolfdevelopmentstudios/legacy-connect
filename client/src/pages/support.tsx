import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Headphones, Plus, Clock, CheckCircle2, AlertCircle, ArrowUpCircle, Circle, MessageSquare, ChevronDown, ChevronUp } from "lucide-react";
import type { SupportTicket } from "@shared/schema";

type TicketWithMeta = SupportTicket & {
  submitterName: string;
  submitterUsername: string;
  organizationName: string | null;
};

const categoryLabels: Record<string, string> = {
  general: "General",
  bug: "Bug Report",
  account: "Account Issue",
  billing: "Billing",
  feature_request: "Feature Request",
};

const priorityConfig: Record<string, { label: string; color: string; icon: typeof Circle }> = {
  low: { label: "Low", color: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300", icon: Circle },
  medium: { label: "Medium", color: "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300", icon: ArrowUpCircle },
  high: { label: "High", color: "bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300", icon: AlertCircle },
  urgent: { label: "Urgent", color: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300", icon: AlertCircle },
};

const statusConfig: Record<string, { label: string; color: string; icon: typeof Circle }> = {
  open: { label: "Open", color: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300", icon: Circle },
  in_progress: { label: "In Progress", color: "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300", icon: Clock },
  resolved: { label: "Resolved", color: "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300", icon: CheckCircle2 },
  closed: { label: "Closed", color: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300", icon: CheckCircle2 },
};

export default function SupportPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [createOpen, setCreateOpen] = useState(false);
  const [expandedTicket, setExpandedTicket] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("general");
  const [priority, setPriority] = useState("medium");
  const [adminNotes, setAdminNotes] = useState("");

  const isSuperAdmin = user?.role === "super_admin";

  const { data: tickets, isLoading } = useQuery<TicketWithMeta[]>({
    queryKey: ["/api/support-tickets"],
  });

  const createTicket = useMutation({
    mutationFn: () =>
      apiRequest("POST", "/api/support-tickets", { subject, description, category, priority }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/support-tickets"] });
      setCreateOpen(false);
      setSubject("");
      setDescription("");
      setCategory("general");
      setPriority("medium");
      toast({ title: "Ticket submitted", description: "Your support ticket has been created." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const updateTicket = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Record<string, string> }) =>
      apiRequest("PATCH", `/api/support-tickets/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/support-tickets"] });
      toast({ title: "Ticket updated" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const filteredTickets = tickets?.filter((t) => {
    if (statusFilter === "all") return true;
    return t.status === statusFilter;
  });

  const openCount = tickets?.filter((t) => t.status === "open").length || 0;
  const inProgressCount = tickets?.filter((t) => t.status === "in_progress").length || 0;
  const resolvedCount = tickets?.filter((t) => t.status === "resolved" || t.status === "closed").length || 0;

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
            <Headphones className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold" data-testid="text-support-title">
              {isSuperAdmin ? "Support Tickets" : "Tech Support"}
            </h1>
            <p className="text-sm text-muted-foreground">
              {isSuperAdmin ? "Manage all support tickets" : "Submit and track support requests"}
            </p>
          </div>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-new-ticket">
              <Plus className="w-4 h-4 mr-2" />
              New Ticket
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Submit Support Ticket</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div className="space-y-2">
                <Label htmlFor="ticket-subject">Subject</Label>
                <Input
                  id="ticket-subject"
                  placeholder="Brief summary of the issue"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  data-testid="input-ticket-subject"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ticket-description">Description</Label>
                <Textarea
                  id="ticket-description"
                  placeholder="Describe the issue in detail..."
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  data-testid="input-ticket-description"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Category</Label>
                  <Select value={category} onValueChange={setCategory}>
                    <SelectTrigger data-testid="select-ticket-category">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="general">General</SelectItem>
                      <SelectItem value="bug">Bug Report</SelectItem>
                      <SelectItem value="account">Account Issue</SelectItem>
                      <SelectItem value="billing">Billing</SelectItem>
                      <SelectItem value="feature_request">Feature Request</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Priority</Label>
                  <Select value={priority} onValueChange={setPriority}>
                    <SelectTrigger data-testid="select-ticket-priority">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="urgent">Urgent</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Button
                className="w-full"
                onClick={() => createTicket.mutate()}
                disabled={createTicket.isPending || !subject.trim() || !description.trim()}
                data-testid="button-submit-ticket"
              >
                {createTicket.isPending ? "Submitting..." : "Submit Ticket"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-yellow-100 dark:bg-yellow-900 flex items-center justify-center">
              <Circle className="w-4 h-4 text-yellow-600 dark:text-yellow-400" />
            </div>
            <div>
              <p className="text-2xl font-bold" data-testid="text-open-count">{openCount}</p>
              <p className="text-xs text-muted-foreground">Open</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center">
              <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-2xl font-bold" data-testid="text-in-progress-count">{inProgressCount}</p>
              <p className="text-xs text-muted-foreground">In Progress</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-green-100 dark:bg-green-900 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <p className="text-2xl font-bold" data-testid="text-resolved-count">{resolvedCount}</p>
              <p className="text-xs text-muted-foreground">Resolved</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center gap-2">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-44" data-testid="select-status-filter">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Tickets</SelectItem>
            <SelectItem value="open">Open</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="resolved">Resolved</SelectItem>
            <SelectItem value="closed">Closed</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-sm text-muted-foreground ml-2">
          {filteredTickets?.length || 0} ticket{(filteredTickets?.length || 0) !== 1 ? "s" : ""}
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-lg" />
          ))}
        </div>
      ) : !filteredTickets?.length ? (
        <Card>
          <CardContent className="p-12 text-center">
            <Headphones className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
            <h3 className="font-semibold text-lg mb-1" data-testid="text-no-tickets">No tickets found</h3>
            <p className="text-sm text-muted-foreground">
              {statusFilter !== "all" ? "No tickets match this filter." : "Submit a ticket if you need technical support."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredTickets.map((ticket) => {
            const isExpanded = expandedTicket === ticket.id;
            const status = statusConfig[ticket.status] || statusConfig.open;
            const pri = priorityConfig[ticket.priority] || priorityConfig.medium;
            const PriorityIcon = pri.icon;

            return (
              <Card key={ticket.id} data-testid={`card-ticket-${ticket.id}`}>
                <CardContent className="p-0">
                  <button
                    className="w-full text-left p-4 flex items-start gap-4"
                    onClick={() => setExpandedTicket(isExpanded ? null : ticket.id)}
                    data-testid={`button-expand-ticket-${ticket.id}`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <h3 className="font-semibold text-sm" data-testid={`text-ticket-subject-${ticket.id}`}>
                          {ticket.subject}
                        </h3>
                        <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${status.color}`}>
                          {status.label}
                        </Badge>
                        <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${pri.color}`}>
                          <PriorityIcon className="w-2.5 h-2.5 mr-0.5" />
                          {pri.label}
                        </Badge>
                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                          {categoryLabels[ticket.category] || ticket.category}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        {isSuperAdmin && (
                          <>
                            <span data-testid={`text-ticket-submitter-${ticket.id}`}>{ticket.submitterName}</span>
                            {ticket.organizationName && (
                              <>
                                <span>·</span>
                                <span>{ticket.organizationName}</span>
                              </>
                            )}
                            <span>·</span>
                          </>
                        )}
                        <span>{new Date(ticket.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                        {ticket.updatedAt !== ticket.createdAt && (
                          <>
                            <span>·</span>
                            <span>Updated {new Date(ticket.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
                          </>
                        )}
                      </div>
                    </div>
                    {isExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-1" /> : <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-1" />}
                  </button>

                  {isExpanded && (
                    <div className="px-4 pb-4 border-t space-y-4 pt-4">
                      <div>
                        <Label className="text-xs text-muted-foreground">Description</Label>
                        <p className="text-sm mt-1 whitespace-pre-wrap" data-testid={`text-ticket-description-${ticket.id}`}>
                          {ticket.description}
                        </p>
                      </div>

                      {ticket.adminNotes && (
                        <div className="bg-muted/50 rounded-lg p-3">
                          <Label className="text-xs text-muted-foreground">Admin Notes</Label>
                          <p className="text-sm mt-1 whitespace-pre-wrap" data-testid={`text-ticket-notes-${ticket.id}`}>
                            {ticket.adminNotes}
                          </p>
                        </div>
                      )}

                      {isSuperAdmin && (
                        <div className="space-y-3 border-t pt-3">
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <Label className="text-xs">Update Status</Label>
                              <Select
                                value={ticket.status}
                                onValueChange={(value) =>
                                  updateTicket.mutate({ id: ticket.id, data: { status: value } })
                                }
                              >
                                <SelectTrigger data-testid={`select-ticket-status-${ticket.id}`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="open">Open</SelectItem>
                                  <SelectItem value="in_progress">In Progress</SelectItem>
                                  <SelectItem value="resolved">Resolved</SelectItem>
                                  <SelectItem value="closed">Closed</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs">Update Priority</Label>
                              <Select
                                value={ticket.priority}
                                onValueChange={(value) =>
                                  updateTicket.mutate({ id: ticket.id, data: { priority: value } })
                                }
                              >
                                <SelectTrigger data-testid={`select-ticket-priority-${ticket.id}`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="low">Low</SelectItem>
                                  <SelectItem value="medium">Medium</SelectItem>
                                  <SelectItem value="high">High</SelectItem>
                                  <SelectItem value="urgent">Urgent</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Admin Notes</Label>
                            <div className="flex gap-2">
                              <Textarea
                                className="text-sm"
                                rows={2}
                                placeholder="Add internal notes..."
                                defaultValue={ticket.adminNotes || ""}
                                onChange={(e) => setAdminNotes(e.target.value)}
                                data-testid={`input-admin-notes-${ticket.id}`}
                              />
                              <Button
                                size="sm"
                                variant="secondary"
                                className="self-end"
                                onClick={() =>
                                  updateTicket.mutate({ id: ticket.id, data: { adminNotes } })
                                }
                                disabled={updateTicket.isPending}
                                data-testid={`button-save-notes-${ticket.id}`}
                              >
                                Save
                              </Button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
