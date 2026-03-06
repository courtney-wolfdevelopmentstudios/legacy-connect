import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Heart, DollarSign, Users, Repeat, Settings, Calendar, Building, Lock, Landmark, CheckCircle2, ExternalLink, AlertCircle } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useTierAccess } from "@/hooks/use-tier";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Donation, Organization } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";
import { useSearch } from "wouter";

const presetAmounts = [10, 25, 50, 100, 250, 500];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parseMonthDay(mmdd: string) {
  const [m, d] = mmdd.split("-").map(Number);
  return { month: m, day: d };
}

function formatMonthDay(mmdd: string) {
  const { month, day } = parseMonthDay(mmdd);
  return `${MONTHS[month - 1]} ${day}`;
}

function getYearLabel(yearType: string, fiscalStart?: string | null, fiscalEnd?: string | null) {
  if (yearType === "fiscal") {
    const start = fiscalStart || "07-01";
    const end = fiscalEnd || "06-30";
    const now = new Date();
    const { month: sm } = parseMonthDay(start);
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    const fyStartYear = currentMonth >= sm ? currentYear : currentYear - 1;
    return `FY ${fyStartYear}–${fyStartYear + 1} (${formatMonthDay(start)} – ${formatMonthDay(end)})`;
  }
  return `${new Date().getFullYear()}`;
}

export default function GivingPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { canAccessGiving, tier, activeOrgId } = useTierAccess();
  const orgId = activeOrgId;
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [isRecurring, setIsRecurring] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editGoal, setEditGoal] = useState("");
  const [editYearType, setEditYearType] = useState("calendar");
  const [editFiscalStart, setEditFiscalStart] = useState("07-01");
  const [editFiscalEnd, setEditFiscalEnd] = useState("06-30");
  const hasAccess = canAccessGiving();
  const isAdmin = user?.role === "admin" || user?.role === "super_admin";

  const searchString = useSearch();
  const params = new URLSearchParams(searchString);
  const paymentStatus = params.get("payment");
  const sessionId = params.get("session_id");
  const stripeConnect = params.get("stripe_connect");

  const { data: org } = useQuery<Organization>({
    queryKey: ["/api/organizations", orgId],
    enabled: !!orgId,
  });

  const { data: donations, isLoading } = useQuery<Donation[]>({
    queryKey: ["/api/organizations", orgId, "donations"],
    enabled: !!orgId && hasAccess,
  });

  const { data: stripeStatus } = useQuery<{ connected: boolean; chargesEnabled: boolean; payoutsEnabled: boolean }>({
    queryKey: ["/api/organizations", orgId, "stripe-connect", "status"],
    enabled: !!orgId && hasAccess,
    queryFn: async () => {
      const res = await fetch(`/api/organizations/${orgId}/stripe-connect/status`, { credentials: 'include' });
      return res.json();
    },
  });

  const confirmPayment = useMutation({
    mutationFn: async (sid: string) => {
      const res = await apiRequest("POST", "/api/donations/confirm", { sessionId: sid });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", orgId, "donations"] });
      toast({ title: "Donation recorded successfully!" });
    },
  });

  useEffect(() => {
    if (paymentStatus === "success" && sessionId) {
      confirmPayment.mutate(sessionId);
      window.history.replaceState({}, '', '/giving');
    }
    if (paymentStatus === "cancelled") {
      toast({ title: "Payment cancelled", variant: "destructive" });
      window.history.replaceState({}, '', '/giving');
    }
    if (stripeConnect === "complete") {
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", orgId, "stripe-connect", "status"] });
      toast({ title: "Bank account connected successfully!" });
      window.history.replaceState({}, '', '/giving');
    }
    if (stripeConnect === "refresh") {
      toast({ title: "Please try connecting again", variant: "destructive" });
      window.history.replaceState({}, '', '/giving');
    }
  }, [paymentStatus, sessionId, stripeConnect]);

  const donateMutation = useMutation({
    mutationFn: async (data: { organizationId: string; amount: number; isRecurring: boolean; message: string }) => {
      const res = await apiRequest("POST", "/api/donations", data);
      return res.json();
    },
    onSuccess: (result) => {
      if (result.checkoutUrl) {
        window.location.href = result.checkoutUrl;
      } else {
        setAmount("");
        setMessage("");
        setIsRecurring(false);
        queryClient.invalidateQueries({ queryKey: ["/api/organizations", orgId, "donations"] });
        toast({ title: "Donation recorded!" });
      }
    },
    onError: (error: Error) => {
      toast({ title: "Donation failed", description: error.message, variant: "destructive" });
    },
  });

  const connectStripe = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/organizations/${orgId}/stripe-connect/onboard`);
      return res.json();
    },
    onSuccess: (result) => {
      if (result.url) window.location.href = result.url;
    },
    onError: () => toast({ title: "Failed to start bank connection", variant: "destructive" }),
  });

  const openStripeDashboard = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/organizations/${orgId}/stripe-connect/dashboard`);
      return res.json();
    },
    onSuccess: (result) => {
      if (result.url) window.open(result.url, '_blank');
    },
    onError: () => toast({ title: "Failed to open dashboard", variant: "destructive" }),
  });

  const updateSettings = useMutation({
    mutationFn: (data: { givingGoal: number; givingYearType: string; fiscalYearStart: string; fiscalYearEnd: string }) =>
      apiRequest("PATCH", `/api/organizations/${orgId}/giving-settings`, data),
    onSuccess: () => {
      setSettingsOpen(false);
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", orgId] });
    },
  });

  const goalAmount = org?.givingGoal || 100000;
  const yearType = org?.givingYearType || "calendar";
  const totalRaised = (donations || []).reduce((sum, d) => sum + d.amount, 0);
  const uniqueDonors = new Set((donations || []).map((d) => d.donorId)).size;
  const recurringCount = (donations || []).filter((d) => d.isRecurring).length;
  const progressPercent = Math.min((totalRaised / goalAmount) * 100, 100);

  const handleDonate = () => {
    const amountCents = Math.round(parseFloat(amount) * 100);
    if (isNaN(amountCents) || amountCents <= 0 || !orgId) return;
    donateMutation.mutate({
      organizationId: orgId,
      amount: amountCents,
      isRecurring,
      message,
    });
  };

  const fiscalStart = org?.fiscalYearStart || "07-01";
  const fiscalEnd = org?.fiscalYearEnd || "06-30";

  const openSettings = () => {
    setEditGoal(String(goalAmount / 100));
    setEditYearType(yearType);
    setEditFiscalStart(fiscalStart);
    setEditFiscalEnd(fiscalEnd);
    setSettingsOpen(true);
  };

  const saveSettings = () => {
    const goalCents = Math.round(parseFloat(editGoal) * 100);
    if (isNaN(goalCents) || goalCents <= 0) return;
    updateSettings.mutate({
      givingGoal: goalCents,
      givingYearType: editYearType,
      fiscalYearStart: editFiscalStart,
      fiscalYearEnd: editFiscalEnd,
    });
  };

  if (!hasAccess) {
    return (
      <div className="max-w-4xl mx-auto p-4 sm:p-6">
        <Card>
          <CardContent className="p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-md bg-muted flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7 text-muted-foreground" />
            </div>
            <div>
              <h2 className="text-xl font-semibold" data-testid="text-giving-locked">Giving & Donations</h2>
              <p className="text-muted-foreground text-sm mt-1">
                The Giving page is available on the Professional plan and above.
              </p>
            </div>
            <Badge variant="secondary" data-testid="badge-current-tier">
              Current plan: {tier.charAt(0).toUpperCase() + tier.slice(1)}
            </Badge>
            <p className="text-sm text-muted-foreground">
              Upgrade to Professional to accept donations and track giving for your chapter.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const hasStripeConnect = stripeStatus?.connected && stripeStatus?.chargesEnabled;

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-giving-title">Support Your Chapter</h1>
          <p className="text-muted-foreground text-sm">Every contribution makes a difference</p>
        </div>
        <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" size="sm" onClick={openSettings} data-testid="button-giving-settings">
              <Settings className="w-4 h-4 mr-1" />
              Goal Settings
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Giving Goal Settings</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div className="space-y-2">
                <label className="text-sm font-medium">Annual Goal Amount</label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    type="number"
                    value={editGoal}
                    onChange={(e) => setEditGoal(e.target.value)}
                    className="pl-9"
                    placeholder="e.g. 1000"
                    data-testid="input-goal-amount"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Year Basis</label>
                <Select value={editYearType} onValueChange={setEditYearType}>
                  <SelectTrigger data-testid="select-year-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="calendar" data-testid="option-calendar">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4" />
                        Calendar Year (Jan – Dec)
                      </div>
                    </SelectItem>
                    <SelectItem value="fiscal" data-testid="option-fiscal">
                      <div className="flex items-center gap-2">
                        <Building className="w-4 h-4" />
                        Fiscal Year (Custom Dates)
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  {editYearType === "calendar"
                    ? "Tracks donations from January 1 to December 31."
                    : `Tracks donations from ${formatMonthDay(editFiscalStart)} to ${formatMonthDay(editFiscalEnd)}.`}
                </p>
              </div>
              {editYearType === "fiscal" && (
                <div className="space-y-3 rounded-md border p-3">
                  <p className="text-sm font-medium">Fiscal Year Dates</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Start Date (MM-DD)</label>
                      <Input
                        value={editFiscalStart}
                        onChange={(e) => setEditFiscalStart(e.target.value)}
                        placeholder="07-01"
                        data-testid="input-fiscal-start"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">End Date (MM-DD)</label>
                      <Input
                        value={editFiscalEnd}
                        onChange={(e) => setEditFiscalEnd(e.target.value)}
                        placeholder="06-30"
                        data-testid="input-fiscal-end"
                      />
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Common examples: Jul 1 – Jun 30 (07-01 / 06-30), Oct 1 – Sep 30 (10-01 / 09-30)
                  </p>
                </div>
              )}
              <Button
                className="w-full"
                onClick={saveSettings}
                disabled={updateSettings.isPending || !editGoal || parseFloat(editGoal) <= 0}
                data-testid="button-save-settings"
              >
                {updateSettings.isPending ? "Saving..." : "Save Settings"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {isAdmin && (
        <Card data-testid="card-stripe-connect">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center">
                  <Landmark className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="font-medium text-sm">Bank Account</p>
                  {hasStripeConnect ? (
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
                      <p className="text-xs text-green-600" data-testid="text-stripe-connected">Connected — ready to receive donations</p>
                    </div>
                  ) : stripeStatus?.connected ? (
                    <div className="flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                      <p className="text-xs text-amber-600" data-testid="text-stripe-pending">Onboarding incomplete — finish setup to accept payments</p>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground" data-testid="text-stripe-not-connected">Connect a bank account to receive donations</p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {hasStripeConnect ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openStripeDashboard.mutate()}
                    disabled={openStripeDashboard.isPending}
                    data-testid="button-stripe-dashboard"
                  >
                    <ExternalLink className="w-4 h-4 mr-1" />
                    Dashboard
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => connectStripe.mutate()}
                    disabled={connectStripe.isPending}
                    data-testid="button-connect-bank"
                  >
                    <Landmark className="w-4 h-4 mr-1" />
                    {connectStripe.isPending ? "Connecting..." : stripeStatus?.connected ? "Finish Setup" : "Connect Bank Account"}
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center">
                <DollarSign className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold" data-testid="text-total-raised">${(totalRaised / 100).toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">Total Raised</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center">
                <Users className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold" data-testid="text-donors">{uniqueDonors}</p>
                <p className="text-xs text-muted-foreground">Donors</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center">
                <Repeat className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold" data-testid="text-recurring">{recurringCount}</p>
                <p className="text-xs text-muted-foreground">Recurring Gifts</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-5 space-y-2">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium" data-testid="text-goal-label">
                {yearType === "fiscal" ? "Fiscal" : "Calendar"} Year Goal ({getYearLabel(yearType, fiscalStart, fiscalEnd)})
              </p>
            </div>
            <p className="text-sm text-muted-foreground" data-testid="text-goal-progress">
              ${(totalRaised / 100).toLocaleString()} / ${(goalAmount / 100).toLocaleString()}
            </p>
          </div>
          <Progress value={progressPercent} className="h-2" data-testid="progress-goal" />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Heart className="w-5 h-5 text-primary" />
              Make a Gift
            </CardTitle>
            <CardDescription>
              Support scholarships, events, and community programs
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {presetAmounts.map((preset) => (
                <Button
                  key={preset}
                  variant={amount === String(preset) ? "default" : "outline"}
                  onClick={() => setAmount(String(preset))}
                  data-testid={`button-amount-${preset}`}
                >
                  ${preset}
                </Button>
              ))}
            </div>
            <div className="relative">
              <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                type="number"
                placeholder="Custom amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="pl-9"
                data-testid="input-donation-amount"
              />
            </div>
            <Textarea
              placeholder="Add a message (optional)"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="min-h-[60px]"
              data-testid="input-donation-message"
            />
            {!hasStripeConnect && (
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Monthly Recurring</p>
                  <p className="text-xs text-muted-foreground">Automatic monthly donation</p>
                </div>
                <Switch
                  checked={isRecurring}
                  onCheckedChange={setIsRecurring}
                  data-testid="switch-recurring"
                />
              </div>
            )}
            <Button
              className="w-full"
              disabled={!amount || parseFloat(amount) <= 0 || donateMutation.isPending}
              onClick={handleDonate}
              data-testid="button-donate"
            >
              {donateMutation.isPending
                ? "Processing..."
                : `Donate $${amount || "0"}${isRecurring ? "/month" : ""}`}
            </Button>
            {hasStripeConnect && (
              <p className="text-xs text-center text-muted-foreground">
                Secure payment powered by Stripe
              </p>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <h3 className="text-lg font-semibold" data-testid="text-recent-donations">Recent Contributions</h3>
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Card key={i}><CardContent className="p-4"><Skeleton className="h-12 w-full" /></CardContent></Card>
              ))}
            </div>
          ) : (donations || []).length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <Heart className="w-10 h-10 mx-auto text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground" data-testid="text-no-donations">No donations yet. Be the first!</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {(donations || []).slice(0, 10).map((donation) => (
                <Card key={donation.id} data-testid={`card-donation-${donation.id}`}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-sm">${(donation.amount / 100).toFixed(2)}</p>
                          {donation.isRecurring && (
                            <Badge variant="secondary" className="text-xs">
                              <Repeat className="w-3 h-3 mr-1" />Monthly
                            </Badge>
                          )}
                        </div>
                        {donation.message && (
                          <p className="text-xs text-muted-foreground mt-1 truncate">{donation.message}</p>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground flex-shrink-0">
                        {formatDistanceToNow(new Date(donation.createdAt), { addSuffix: true })}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
