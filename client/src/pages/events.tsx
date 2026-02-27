import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Calendar, MapPin, Clock, Users, Video, Plus, CheckCircle, Trash2, AlertTriangle, Lock } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useTierAccess } from "@/hooks/use-tier";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { Event, User } from "@shared/schema";
import { format } from "date-fns";

const eventFormSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().min(1, "Description is required"),
  date: z.string().min(1, "Date is required"),
  time: z.string().min(1, "Time is required"),
  location: z.string().min(1, "Location is required"),
  eventType: z.string().default("everyone"),
  isVirtual: z.boolean().default(false),
  meetingLink: z.string().optional(),
});

function EventCard({ event, members }: { event: Event; members: User[] }) {
  const { user } = useAuth();
  const isAttending = event.attendees?.includes(user?.id || "");
  const host = members.find((m) => m.id === event.hostId);
  const isPast = new Date(event.date) < new Date();

  const attendMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/events/${event.id}/attend`),
    onSuccess: () => {
      if (user?.organizationId) {
        queryClient.invalidateQueries({ queryKey: ["/api/organizations", user.organizationId, "events"] });
      }
    },
  });

  return (
    <Card className={`hover-elevate ${isPast ? "opacity-70" : ""}`} data-testid={`card-event-${event.id}`}>
      <CardContent className="p-5">
        <div className="flex flex-col sm:flex-row sm:items-start gap-4">
          <div className="flex-shrink-0 w-14 h-14 rounded-md bg-primary/10 flex flex-col items-center justify-center">
            <span className="text-primary font-bold text-lg leading-tight">
              {format(new Date(event.date), "dd")}
            </span>
            <span className="text-primary text-[10px] uppercase font-medium">
              {format(new Date(event.date), "MMM")}
            </span>
          </div>
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-semibold" data-testid={`text-event-title-${event.id}`}>{event.title}</h3>
                <p className="text-sm text-muted-foreground line-clamp-2">{event.description}</p>
              </div>
              <div className="flex gap-1 flex-shrink-0">
                {event.isVirtual && <Badge variant="secondary" className="text-xs"><Video className="w-3 h-3 mr-1" />Virtual</Badge>}
                {event.eventType !== "everyone" && (
                  <Badge variant="outline" className="text-xs capitalize">{event.eventType?.replace("-", " ")}</Badge>
                )}
              </div>
            </div>
            <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
              <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{event.time}</span>
              <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{event.location}</span>
              <span className="flex items-center gap-1"><Users className="w-3 h-3" />{event.attendees?.length || 0} attending</span>
            </div>
            {host && (
              <p className="text-xs text-muted-foreground">
                Hosted by {host.firstName} {host.lastName}
              </p>
            )}
          </div>
          {!isPast && (
            <Button
              size="sm"
              variant={isAttending ? "secondary" : "default"}
              onClick={() => attendMutation.mutate()}
              disabled={attendMutation.isPending}
              className="flex-shrink-0"
              data-testid={`button-attend-${event.id}`}
            >
              {isAttending ? (
                <>
                  <CheckCircle className="w-4 h-4 mr-1" />
                  Attending
                </>
              ) : (
                "RSVP"
              )}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default function EventsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { canAccessEvents, tier } = useTierAccess();
  const orgId = user?.organizationId;
  const [dialogOpen, setDialogOpen] = useState(false);
  const [showBulkDeleteDialog, setShowBulkDeleteDialog] = useState(false);
  const isAdmin = user?.role === "president" || user?.role === "admin" || user?.role === "super_admin";
  const hasAccess = canAccessEvents();

  const { data: eventsData, isLoading } = useQuery<Event[]>({
    queryKey: ["/api/organizations", orgId, "events"],
    enabled: !!orgId && hasAccess,
  });

  const { data: members = [] } = useQuery<User[]>({
    queryKey: ["/api/organizations", orgId, "members"],
    enabled: !!orgId && hasAccess,
  });

  const form = useForm({
    resolver: zodResolver(eventFormSchema),
    defaultValues: {
      title: "", description: "", date: "", time: "", location: "",
      eventType: "everyone", isVirtual: false, meetingLink: "",
    },
  });

  const createEvent = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/events", { ...data, organizationId: orgId }),
    onSuccess: () => {
      setDialogOpen(false);
      form.reset();
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", orgId, "events"] });
    },
  });

  const bulkDeleteEvents = useMutation({
    mutationFn: () => apiRequest("DELETE", `/api/organizations/${orgId}/events`),
    onSuccess: () => {
      setShowBulkDeleteDialog(false);
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", orgId, "events"] });
      toast({ title: "All events deleted", description: "The events calendar has been cleared." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete events.", variant: "destructive" });
    },
  });

  if (!hasAccess) {
    return (
      <div className="max-w-3xl mx-auto p-4 sm:p-6">
        <Card>
          <CardContent className="p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-md bg-muted flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7 text-muted-foreground" />
            </div>
            <div>
              <h2 className="text-xl font-semibold" data-testid="text-events-locked">Events Calendar</h2>
              <p className="text-muted-foreground text-sm mt-1">
                The Events Calendar is available on the Professional plan and above.
              </p>
            </div>
            <Badge variant="secondary" data-testid="badge-current-tier">
              Current plan: {tier.charAt(0).toUpperCase() + tier.slice(1)}
            </Badge>
            <p className="text-sm text-muted-foreground">
              Upgrade to Professional to create and manage events for your chapter.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const now = new Date();
  const upcoming = (eventsData || []).filter((e) => new Date(e.date) >= now);
  const past = (eventsData || []).filter((e) => new Date(e.date) < now);

  return (
    <div className="max-w-3xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-events-title">Events</h1>
          <p className="text-muted-foreground text-sm">{upcoming.length} upcoming events</p>
        </div>
        <div className="flex items-center gap-2">
          {isAdmin && (eventsData || []).length > 0 && (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => setShowBulkDeleteDialog(true)}
              data-testid="button-bulk-delete-events"
            >
              <Trash2 className="w-4 h-4 mr-1" />
              Clear All
            </Button>
          )}
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-create-event">
                <Plus className="w-4 h-4 mr-1" />
                New Event
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Create Event</DialogTitle>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit((data) => createEvent.mutate(data))} className="space-y-4">
                  <FormField control={form.control} name="title" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Title</FormLabel>
                      <FormControl><Input data-testid="input-event-title" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="description" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl><Textarea data-testid="input-event-description" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <div className="grid grid-cols-2 gap-3">
                    <FormField control={form.control} name="date" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Date</FormLabel>
                        <FormControl><Input type="date" data-testid="input-event-date" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="time" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Time</FormLabel>
                        <FormControl><Input placeholder="6:00 PM" data-testid="input-event-time" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>
                  <FormField control={form.control} name="location" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Location</FormLabel>
                      <FormControl><Input data-testid="input-event-location" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="eventType" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Event Type</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-event-type"><SelectValue /></SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="everyone">Everyone</SelectItem>
                          <SelectItem value="alumni-only">Alumni Only</SelectItem>
                          <SelectItem value="student-only">Students Only</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="isVirtual" render={({ field }) => (
                    <FormItem className="flex items-center justify-between">
                      <FormLabel>Virtual Event</FormLabel>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} data-testid="switch-virtual" />
                      </FormControl>
                    </FormItem>
                  )} />
                  <Button type="submit" className="w-full" disabled={createEvent.isPending} data-testid="button-submit-event">
                    {createEvent.isPending ? "Creating..." : "Create Event"}
                  </Button>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i}><CardContent className="p-5"><Skeleton className="h-20 w-full" /></CardContent></Card>
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          {upcoming.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold" data-testid="text-upcoming-events">Upcoming</h2>
              {upcoming.map((event) => (
                <EventCard key={event.id} event={event} members={members as User[]} />
              ))}
            </div>
          )}
          {past.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-muted-foreground" data-testid="text-past-events">Past Events</h2>
              {past.map((event) => (
                <EventCard key={event.id} event={event} members={members as User[]} />
              ))}
            </div>
          )}
          {(eventsData || []).length === 0 && (
            <Card>
              <CardContent className="p-8 text-center">
                <Calendar className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
                <p className="text-muted-foreground" data-testid="text-no-events">No events yet. Create the first one!</p>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      <Dialog open={showBulkDeleteDialog} onOpenChange={setShowBulkDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-destructive" />
              Delete All Events
            </DialogTitle>
            <DialogDescription>
              This will permanently delete all events from your chapter. This action cannot be undone. This is typically done at the end of the year to give the new chapter a clean slate.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowBulkDeleteDialog(false)} data-testid="button-cancel-bulk-delete-events">
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => bulkDeleteEvents.mutate()}
              disabled={bulkDeleteEvents.isPending}
              data-testid="button-confirm-bulk-delete-events"
            >
              {bulkDeleteEvents.isPending ? "Deleting..." : "Delete All Events"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
