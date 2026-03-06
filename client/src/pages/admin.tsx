import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Users, Building2, BarChart3, DollarSign, Newspaper,
  Calendar, TrendingUp, Search, Trash2, Shield,
  GraduationCap, UserCheck, AlertTriangle, Crown, Sparkles,
  Plus, X as XIcon, Link2, Check, XCircle, Copy, RefreshCw, Clock, UserPlus,
  MapPin, Activity, Zap, Mail, Eye, Send, Pencil, ArrowLeft
} from "lucide-react";
import type { Organization, User, UserOrganization, EmailTemplate } from "@shared/schema";

type SafeUser = Omit<User, "password">;

interface Analytics {
  totals: {
    users: number;
    organizations: number;
    posts: number;
    donations: number;
    events: number;
    totalRevenue: number;
    recurringDonations: number;
    alumniCount: number;
    studentCount: number;
  };
  activityStats: {
    totalLogins30d: number;
    avgLoginsPerUser30d: number;
    activeUsersToday: number;
    activeUsers7d: number;
    activeUsers30d: number;
    dailyLogins: { date: string; count: number }[];
  };
  locationStats: {
    usersByLocation: { location: string; count: number }[];
  };
  donationStats: {
    monthlyDonations: { month: string; count: number; total: number }[];
    avgDonationAmount: number;
  };
  orgStats: {
    id: string;
    name: string;
    slug: string;
    address: string | null;
    tier: string;
    isActive: boolean;
    logo: string | null;
    memberCount: number;
    alumniCount: number;
    studentCount: number;
    postCount: number;
    eventCount: number;
    donationCount: number;
    totalRevenue: number;
    recentActivityCount: number;
    loginsLast30d: number;
    avgDonation: number;
    locations: { location: string; count: number }[];
  }[];
}

function StatCard({ title, value, subtitle, icon: Icon }: { title: string; value: string | number; subtitle?: string; icon: any }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground font-medium">{title}</p>
            <p className="text-2xl font-bold" data-testid={`stat-${title.toLowerCase().replace(/\s+/g, "-")}`}>{value}</p>
            {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          <div className="p-2 rounded-md bg-primary/10">
            <Icon className="w-4 h-4 text-primary" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function getTierBadgeVariant(tier: string): "default" | "secondary" | "destructive" | "outline" {
  if (tier === "enterprise") return "destructive";
  if (tier === "professional") return "default";
  return "secondary";
}

function getTierLabel(tier: string) {
  const labels: Record<string, string> = {
    basic: "Basic",
    professional: "Professional",
    enterprise: "Enterprise",
  };
  return labels[tier] || tier;
}

function getRoleLabel(role: string) {
  const labels: Record<string, string> = {
    super_admin: "Super Admin",
    admin: "Admin",
    contributor: "Contributor",
  };
  return labels[role] || role;
}

function getRoleBadgeVariant(role: string): "default" | "secondary" | "destructive" | "outline" {
  if (role === "super_admin") return "destructive";
  if (role === "admin") return "default";
  return "secondary";
}

export default function AdminPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState<SafeUser | null>(null);
  const [orgFilter, setOrgFilter] = useState<string>("all");
  const [membershipUser, setMembershipUser] = useState<SafeUser | null>(null);
  const [addChapterOrgId, setAddChapterOrgId] = useState<string>("");
  const [editingTemplate, setEditingTemplate] = useState<EmailTemplate | null>(null);
  const [templateSubject, setTemplateSubject] = useState("");
  const [templateHeading, setTemplateHeading] = useState("");
  const [templateBody, setTemplateBody] = useState("");
  const [templateButtonText, setTemplateButtonText] = useState("");
  const [templateButtonColor, setTemplateButtonColor] = useState("#3B82F6");
  const [templateActive, setTemplateActive] = useState(true);
  const [previewMode, setPreviewMode] = useState(false);

  const isSuperAdmin = user?.role === "super_admin";

  const { data: analytics, isLoading: analyticsLoading } = useQuery<Analytics>({
    queryKey: ["/api/admin/analytics"],
    enabled: isSuperAdmin,
  });

  const { data: allUsers, isLoading: usersLoading } = useQuery<SafeUser[]>({
    queryKey: ["/api/admin/users"],
    enabled: isSuperAdmin,
  });

  const { data: allOrgs } = useQuery<Organization[]>({
    queryKey: ["/api/admin/organizations"],
    enabled: isSuperAdmin,
  });

  const invalidateUserCaches = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
    queryClient.invalidateQueries({ queryKey: ["/api/admin/analytics"] });
    queryClient.invalidateQueries({ queryKey: ["/api/organizations"] });
    queryClient.invalidateQueries({ queryKey: ["/api/users"] });
  };

  const updateRole = useMutation({
    mutationFn: ({ id, role }: { id: string; role: string }) =>
      apiRequest("PATCH", `/api/admin/users/${id}/role`, { role }),
    onSuccess: () => {
      invalidateUserCaches();
      toast({ title: "Role updated successfully" });
    },
    onError: () => toast({ title: "Failed to update role", variant: "destructive" }),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiRequest("PATCH", `/api/admin/users/${id}/status`, { status }),
    onSuccess: () => {
      invalidateUserCaches();
      toast({ title: "Status updated successfully" });
    },
    onError: () => toast({ title: "Failed to update status", variant: "destructive" }),
  });

  const updateOrg = useMutation({
    mutationFn: ({ id, organizationId }: { id: string; organizationId: string | null }) =>
      apiRequest("PATCH", `/api/admin/users/${id}/organization`, { organizationId }),
    onSuccess: () => {
      invalidateUserCaches();
      toast({ title: "Organization updated successfully" });
    },
    onError: () => toast({ title: "Failed to update organization", variant: "destructive" }),
  });

  const deleteUser = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/admin/users/${id}`),
    onSuccess: () => {
      setDeleteConfirm(null);
      invalidateUserCaches();
      toast({ title: "User deleted successfully" });
    },
    onError: () => toast({ title: "Failed to delete user", variant: "destructive" }),
  });

  const { data: membershipUserOrgs } = useQuery<(UserOrganization & { organization: Organization | null })[]>({
    queryKey: ["/api/users", membershipUser?.id, "organizations"],
    enabled: !!membershipUser?.id,
  });

  const addUserChapter = useMutation({
    mutationFn: ({ userId, organizationId }: { userId: string; organizationId: string }) =>
      apiRequest("POST", `/api/users/${userId}/organizations`, { organizationId }),
    onSuccess: () => {
      setAddChapterOrgId("");
      queryClient.invalidateQueries({ queryKey: ["/api/users", membershipUser?.id, "organizations"] });
      toast({ title: "Chapter membership added" });
    },
    onError: (error: any) => toast({ title: error?.message || "Failed to add chapter", variant: "destructive" }),
  });

  const removeUserChapter = useMutation({
    mutationFn: ({ userId, organizationId }: { userId: string; organizationId: string }) =>
      apiRequest("DELETE", `/api/users/${userId}/organizations/${organizationId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users", membershipUser?.id, "organizations"] });
      toast({ title: "Chapter membership removed" });
    },
    onError: () => toast({ title: "Failed to remove chapter", variant: "destructive" }),
  });

  const updateOrgTier = useMutation({
    mutationFn: ({ id, tier, billingInterval }: { id: string; tier?: string; billingInterval?: string }) =>
      apiRequest("PATCH", `/api/admin/organizations/${id}/tier`, { tier, billingInterval }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/analytics"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/organizations"] });
      queryClient.invalidateQueries({ queryKey: ["/api/organizations"] });
      toast({ title: "Updated successfully" });
    },
    onError: () => toast({ title: "Failed to update", variant: "destructive" }),
  });

  const updateOrgParent = useMutation({
    mutationFn: ({ id, parentOrganizationId }: { id: string; parentOrganizationId: string | null }) =>
      apiRequest("PATCH", `/api/admin/organizations/${id}/parent`, { parentOrganizationId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/analytics"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/organizations"] });
      queryClient.invalidateQueries({ queryKey: ["/api/organizations"] });
      toast({ title: "Parent organization updated successfully" });
    },
    onError: (error: any) => {
      const message = error?.message || "Failed to update parent organization";
      toast({ title: message, variant: "destructive" });
    },
  });

  const [requestsOrgFilter, setRequestsOrgFilter] = useState<string>("all");

  const { data: joinRequestsByOrg } = useQuery<any[]>({
    queryKey: ["/api/organizations", requestsOrgFilter === "all" ? user?.organizationId : requestsOrgFilter, "requests"],
    enabled: isSuperAdmin && !!(requestsOrgFilter === "all" ? user?.organizationId : requestsOrgFilter),
  });

  const allOrgRequests = useQuery<Record<string, any[]>>({
    queryKey: ["/api/admin/all-join-requests"],
    queryFn: async () => {
      if (!allOrgs) return {};
      const results: Record<string, any[]> = {};
      for (const org of allOrgs) {
        try {
          const res = await fetch(`/api/organizations/${org.id}/requests`, { credentials: "include" });
          if (res.ok) {
            const data = await res.json();
            if (data.length > 0) results[org.id] = data;
          }
        } catch {}
      }
      return results;
    },
    enabled: isSuperAdmin && !!allOrgs,
  });

  const allJoinRequests = allOrgRequests.data
    ? Object.entries(allOrgRequests.data).flatMap(([orgId, requests]) =>
        requests.map((r: any) => ({ ...r, orgName: allOrgs?.find(o => o.id === orgId)?.name || "Unknown" }))
      )
    : [];

  const filteredJoinRequests = requestsOrgFilter === "all"
    ? allJoinRequests
    : allJoinRequests.filter(r => r.organizationId === requestsOrgFilter);

  const reviewRequest = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "approved" | "rejected" }) =>
      apiRequest("PATCH", `/api/organizations/requests/${id}`, { action }),
    onSuccess: () => {
      allOrgRequests.refetch();
      invalidateUserCaches();
      toast({ title: "Request reviewed successfully" });
    },
    onError: () => toast({ title: "Failed to review request", variant: "destructive" }),
  });

  const regenerateInvite = useMutation({
    mutationFn: (orgId: string) => apiRequest("POST", `/api/organizations/${orgId}/regenerate-invite`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/organizations"] });
      queryClient.invalidateQueries({ queryKey: ["/api/organizations"] });
      toast({ title: "Invite link regenerated" });
    },
    onError: () => toast({ title: "Failed to regenerate invite link", variant: "destructive" }),
  });

  const { data: emailTemplatesData, isLoading: emailTemplatesLoading } = useQuery<EmailTemplate[]>({
    queryKey: ["/api/admin/email-templates"],
    enabled: isSuperAdmin,
  });

  const updateTemplate = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Record<string, any> }) =>
      apiRequest("PATCH", `/api/admin/email-templates/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/email-templates"] });
      toast({ title: "Template updated successfully" });
      setEditingTemplate(null);
    },
    onError: (error: Error) => {
      toast({ title: "Failed to update template", description: error.message, variant: "destructive" });
    },
  });

  const sendTestEmail = useMutation({
    mutationFn: (id: string) => apiRequest("POST", `/api/admin/email-templates/${id}/test`),
    onSuccess: () => {
      toast({ title: "Test email sent", description: `Check ${user?.email} for the test email` });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to send test email", description: error.message, variant: "destructive" });
    },
  });

  const openTemplateEditor = (template: EmailTemplate) => {
    setEditingTemplate(template);
    setTemplateSubject(template.subject);
    setTemplateHeading(template.heading);
    setTemplateBody(template.bodyHtml);
    setTemplateButtonText(template.buttonText || "");
    setTemplateButtonColor(template.buttonColor || "#3B82F6");
    setTemplateActive(template.isActive);
    setPreviewMode(false);
  };

  const handleTemplateSave = () => {
    if (!editingTemplate) return;
    const updates: Record<string, any> = {};
    if (templateSubject !== editingTemplate.subject) updates.subject = templateSubject;
    if (templateHeading !== editingTemplate.heading) updates.heading = templateHeading;
    if (templateBody !== editingTemplate.bodyHtml) updates.bodyHtml = templateBody;
    if (templateButtonText !== (editingTemplate.buttonText || "")) updates.buttonText = templateButtonText || null;
    if (templateButtonColor !== (editingTemplate.buttonColor || "#3B82F6")) updates.buttonColor = templateButtonColor;
    if (templateActive !== editingTemplate.isActive) updates.isActive = templateActive;
    if (Object.keys(updates).length === 0) {
      toast({ title: "No changes to save" });
      return;
    }
    updateTemplate.mutate({ id: editingTemplate.id, data: updates });
  };

  const getTemplateTypeIcon = (type: string) => {
    const icons: Record<string, string> = {
      welcome: "👋",
      password_reset: "🔑",
      donation_receipt: "🎁",
      join_request_notification: "📥",
      join_request_decision: "✅",
    };
    return icons[type] || "📧";
  };

  const getTemplateVariableHelp = (type: string): string[] => {
    const base = ["{{APP_NAME}}", "{{firstName}}", "{{lastName}}"];
    const extras: Record<string, string[]> = {
      welcome: [],
      password_reset: [],
      donation_receipt: ["{{orgName}}", "{{amount}}", "{{donationDate}}", "{{donationType}}"],
      join_request_notification: ["{{orgName}}", "{{requesterName}}", "{{requesterEmail}}"],
      join_request_decision: ["{{orgName}}", "{{decision}}", "{{decisionTitle}}", "{{decisionBody}}", "{{decisionButton}}", "{{decisionColor}}"],
    };
    return [...base, ...(extras[type] || [])];
  };

  const filteredUsers = (allUsers || []).filter((u) => {
    const matchesSearch =
      !searchQuery ||
      `${u.firstName} ${u.lastName}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesOrg = orgFilter === "all" || u.organizationId === orgFilter || (orgFilter === "none" && !u.organizationId);
    return matchesSearch && matchesOrg;
  });

  const getOrgName = (orgId: string | null) => {
    if (!orgId) return "None";
    return allOrgs?.find((o) => o.id === orgId)?.name || "Unknown";
  };

  if (analyticsLoading || usersLoading) {
    return (
      <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
        <div className="space-y-2">
          <div className="h-8 w-64 bg-muted animate-pulse rounded" />
          <div className="h-4 w-96 bg-muted animate-pulse rounded" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="h-24 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  const t = analytics?.totals;

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <Shield className="w-6 h-6 text-primary" />
          <h1 className="text-2xl font-bold" data-testid="text-admin-title">Super Admin Dashboard</h1>
        </div>
        <p className="text-muted-foreground mt-1">Platform-wide oversight and user management</p>
      </div>

      <Tabs defaultValue="analytics" data-testid="admin-tabs">
        <TabsList className="grid w-full grid-cols-5 max-w-2xl">
          <TabsTrigger value="analytics" data-testid="tab-analytics">Analytics</TabsTrigger>
          <TabsTrigger value="users" data-testid="tab-users">Users</TabsTrigger>
          <TabsTrigger value="organizations" data-testid="tab-organizations">Organizations</TabsTrigger>
          <TabsTrigger value="requests" data-testid="tab-requests">Requests</TabsTrigger>
          <TabsTrigger value="emails" data-testid="tab-emails">
            <Mail className="w-3.5 h-3.5 mr-1" />
            Emails
          </TabsTrigger>
        </TabsList>

        <TabsContent value="analytics" className="space-y-6 mt-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard title="Total Users" value={t?.users || 0} icon={Users} subtitle={`${t?.alumniCount || 0} alumni, ${t?.studentCount || 0} students`} />
            <StatCard title="Organizations" value={t?.organizations || 0} icon={Building2} />
            <StatCard title="Total Revenue" value={`$${((t?.totalRevenue || 0) / 100).toLocaleString()}`} icon={DollarSign} subtitle={`${t?.recurringDonations || 0} recurring`} />
            <StatCard title="Donations" value={t?.donations || 0} icon={TrendingUp} />
            <StatCard title="Posts" value={t?.posts || 0} icon={Newspaper} />
            <StatCard title="Events" value={t?.events || 0} icon={Calendar} />
            <StatCard title="Alumni" value={t?.alumniCount || 0} icon={UserCheck} />
            <StatCard title="Students" value={t?.studentCount || 0} icon={GraduationCap} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Activity className="w-4 h-4" />
                  Platform Activity
                  <Badge variant="secondary" className="ml-auto text-[10px]">30 days</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-3 mb-4">
                  <div className="text-center p-2 rounded-lg bg-muted/50">
                    <p className="text-lg font-bold" data-testid="stat-active-today">{analytics?.activityStats.activeUsersToday || 0}</p>
                    <p className="text-[10px] text-muted-foreground">Active Today</p>
                  </div>
                  <div className="text-center p-2 rounded-lg bg-muted/50">
                    <p className="text-lg font-bold" data-testid="stat-active-7d">{analytics?.activityStats.activeUsers7d || 0}</p>
                    <p className="text-[10px] text-muted-foreground">Active 7d</p>
                  </div>
                  <div className="text-center p-2 rounded-lg bg-muted/50">
                    <p className="text-lg font-bold" data-testid="stat-active-30d">{analytics?.activityStats.activeUsers30d || 0}</p>
                    <p className="text-[10px] text-muted-foreground">Active 30d</p>
                  </div>
                </div>
                <div className="space-y-1 mb-2">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{analytics?.activityStats.totalLogins30d || 0} total logins</span>
                    <span>{analytics?.activityStats.avgLoginsPerUser30d || 0} avg/user</span>
                  </div>
                </div>
                <div className="flex items-end gap-[2px] h-20" data-testid="chart-daily-logins">
                  {(analytics?.activityStats.dailyLogins || []).map((day, i) => {
                    const maxCount = Math.max(...(analytics?.activityStats.dailyLogins.map(d => d.count) || [1]), 1);
                    const height = day.count > 0 ? Math.max((day.count / maxCount) * 100, 8) : 4;
                    return (
                      <div
                        key={i}
                        className="flex-1 rounded-t transition-all hover:opacity-80 group relative"
                        style={{
                          height: `${height}%`,
                          backgroundColor: day.count > 0 ? "hsl(var(--primary))" : "hsl(var(--muted))",
                          opacity: day.count > 0 ? 0.4 + (day.count / maxCount) * 0.6 : 0.3,
                        }}
                        title={`${day.date}: ${day.count} logins`}
                      />
                    );
                  })}
                </div>
                <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
                  <span>30d ago</span>
                  <span>Today</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <MapPin className="w-4 h-4" />
                  User Locations
                </CardTitle>
              </CardHeader>
              <CardContent>
                {analytics?.locationStats.usersByLocation.length ? (
                  <div className="space-y-2">
                    {analytics.locationStats.usersByLocation.slice(0, 8).map((loc, i) => {
                      const maxCount = analytics.locationStats.usersByLocation[0]?.count || 1;
                      const pct = (loc.count / (t?.users || 1)) * 100;
                      return (
                        <div key={i} className="space-y-1">
                          <div className="flex justify-between text-sm">
                            <span className="font-medium truncate" data-testid={`text-location-${i}`}>{loc.location}</span>
                            <span className="text-muted-foreground text-xs flex-shrink-0 ml-2">{loc.count} ({pct.toFixed(0)}%)</span>
                          </div>
                          <div className="h-2 bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary rounded-full transition-all"
                              style={{ width: `${(loc.count / maxCount) * 100}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                    {analytics.locationStats.usersByLocation.length === 0 && (
                      <p className="text-sm text-muted-foreground text-center py-4">No location data available</p>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-8">No location data available</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <DollarSign className="w-4 h-4" />
                  Donation Trends
                  <Badge variant="secondary" className="ml-auto text-[10px]">12 months</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div className="text-center p-2 rounded-lg bg-muted/50">
                    <p className="text-lg font-bold" data-testid="stat-avg-donation">${((analytics?.donationStats.avgDonationAmount || 0) / 100).toFixed(0)}</p>
                    <p className="text-[10px] text-muted-foreground">Avg Donation</p>
                  </div>
                  <div className="text-center p-2 rounded-lg bg-muted/50">
                    <p className="text-lg font-bold" data-testid="stat-recurring-count">{t?.recurringDonations || 0}</p>
                    <p className="text-[10px] text-muted-foreground">Recurring</p>
                  </div>
                </div>
                <div className="flex items-end gap-[3px] h-20" data-testid="chart-monthly-donations">
                  {(analytics?.donationStats.monthlyDonations || []).map((m, i) => {
                    const maxTotal = Math.max(...(analytics?.donationStats.monthlyDonations.map(d => d.total) || [1]), 1);
                    const height = m.total > 0 ? Math.max((m.total / maxTotal) * 100, 8) : 4;
                    const monthLabel = new Date(m.month + "-01").toLocaleDateString("en-US", { month: "short" });
                    return (
                      <div
                        key={i}
                        className="flex-1 rounded-t transition-all hover:opacity-80"
                        style={{
                          height: `${height}%`,
                          backgroundColor: m.total > 0 ? "hsl(var(--chart-2, 142 71% 45%))" : "hsl(var(--muted))",
                          opacity: m.total > 0 ? 0.5 + (m.total / maxTotal) * 0.5 : 0.3,
                        }}
                        title={`${monthLabel}: ${m.count} donations, $${(m.total / 100).toLocaleString()}`}
                      />
                    );
                  })}
                </div>
                <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
                  <span>{analytics?.donationStats.monthlyDonations[0]?.month ? new Date(analytics.donationStats.monthlyDonations[0].month + "-01").toLocaleDateString("en-US", { month: "short", year: "2-digit" }) : ""}</span>
                  <span>Now</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Zap className="w-4 h-4" />
                  Organization Engagement
                  <Badge variant="secondary" className="ml-auto text-[10px]">30 days</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {[...(analytics?.orgStats || [])]
                    .sort((a, b) => b.recentActivityCount - a.recentActivityCount)
                    .map((org) => {
                      const maxActivity = Math.max(...(analytics?.orgStats.map(o => o.recentActivityCount) || [1]), 1);
                      return (
                        <div key={org.id} className="space-y-1" data-testid={`engagement-org-${org.id}`}>
                          <div className="flex justify-between items-center">
                            <div className="flex items-center gap-2 min-w-0">
                              {org.logo ? (
                                <img src={org.logo} alt={org.name} className="w-5 h-5 rounded object-cover flex-shrink-0" />
                              ) : (
                                <div className="w-5 h-5 rounded bg-primary/10 flex items-center justify-center flex-shrink-0">
                                  <Building2 className="w-3 h-3 text-primary" />
                                </div>
                              )}
                              <span className="text-sm font-medium truncate">{org.name}</span>
                            </div>
                            <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                              <span className="text-xs text-muted-foreground">{org.recentActivityCount} actions</span>
                              <span className="text-xs text-muted-foreground">·</span>
                              <span className="text-xs text-muted-foreground">{org.loginsLast30d} logins</span>
                            </div>
                          </div>
                          <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary rounded-full transition-all"
                              style={{ width: `${maxActivity > 0 ? (org.recentActivityCount / maxActivity) * 100 : 0}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  {(!analytics?.orgStats || analytics.orgStats.length === 0) && (
                    <p className="text-sm text-muted-foreground text-center py-4">No organizations yet</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5" />
                Organization Breakdown
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {analytics?.orgStats.map((org) => (
                  <div key={org.id} className="flex items-start gap-4 p-3 rounded-lg border" data-testid={`org-stat-${org.id}`}>
                    <div className="flex-shrink-0">
                      {org.logo ? (
                        <img src={org.logo} alt={org.name} className="w-10 h-10 rounded-md object-cover" />
                      ) : (
                        <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center">
                          <Building2 className="w-5 h-5 text-primary" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-medium truncate">{org.name}</p>
                        <Badge variant={org.isActive ? "default" : "secondary"}>{org.isActive ? "Active" : "Inactive"}</Badge>
                        <Badge variant={getTierBadgeVariant(org.tier)}>
                          {org.tier === "enterprise" && <Crown className="w-3 h-3 mr-1" />}
                          {org.tier === "professional" && <Sparkles className="w-3 h-3 mr-1" />}
                          {getTierLabel(org.tier)}
                        </Badge>
                      </div>
                      {org.address && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                          <MapPin className="w-3 h-3" />
                          <span data-testid={`text-org-address-${org.id}`}>{org.address}</span>
                        </div>
                      )}
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground mt-1">
                        <span>{org.memberCount} members</span>
                        <span>{org.alumniCount} alumni</span>
                        <span>{org.postCount} posts</span>
                        <span>{org.eventCount} events</span>
                        <span>{org.donationCount} donations</span>
                        <span>${(org.totalRevenue / 100).toLocaleString()} raised</span>
                        <span>{org.loginsLast30d} logins (30d)</span>
                        <span>{org.recentActivityCount} recent actions</span>
                      </div>
                      {org.locations.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {org.locations.slice(0, 4).map((loc, i) => (
                            <Badge key={i} variant="outline" className="text-[10px] px-1.5 py-0">
                              <MapPin className="w-2.5 h-2.5 mr-0.5" />
                              {loc.location} ({loc.count})
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {(!analytics?.orgStats || analytics.orgStats.length === 0) && (
                  <p className="text-muted-foreground text-center py-4">No organizations yet</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="users" className="space-y-4 mt-6">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search users by name, username, or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
                data-testid="input-user-search"
              />
            </div>
            <Select value={orgFilter} onValueChange={setOrgFilter}>
              <SelectTrigger className="w-full sm:w-[200px]" data-testid="select-org-filter">
                <SelectValue placeholder="Filter by org" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Organizations</SelectItem>
                <SelectItem value="none">No Organization</SelectItem>
                {(allOrgs || []).map((org) => (
                  <SelectItem key={org.id} value={org.id}>{org.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <p className="text-sm text-muted-foreground" data-testid="text-user-count">
            Showing {filteredUsers.length} of {allUsers?.length || 0} users
          </p>

          <div className="space-y-2">
            {filteredUsers.map((u) => (
              <Card key={u.id} data-testid={`user-card-${u.id}`}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10 flex-shrink-0">
                      {u.avatar && <AvatarImage src={u.avatar} />}
                      <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                        {u.firstName?.[0]}{u.lastName?.[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-medium">{u.firstName} {u.lastName}</p>
                        <Badge variant={getRoleBadgeVariant(u.role)} data-testid={`badge-role-${u.id}`}>
                          {getRoleLabel(u.role)}
                        </Badge>
                        <Badge variant="outline" data-testid={`badge-status-${u.id}`}>
                          {u.status === "alumni" ? "Alumni" : "Student"}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap gap-x-3 text-xs text-muted-foreground mt-0.5">
                        <span>@{u.username}</span>
                        <span>{u.email}</span>
                        <span>{getOrgName(u.organizationId)}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Select
                        value={u.role}
                        onValueChange={(role) => updateRole.mutate({ id: u.id, role })}
                        disabled={u.id === user?.id}
                      >
                        <SelectTrigger className="w-[140px] h-8 text-xs" data-testid={`select-role-${u.id}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="contributor">Contributor</SelectItem>
                          <SelectItem value="admin">Admin</SelectItem>
                          <SelectItem value="super_admin">Super Admin</SelectItem>
                        </SelectContent>
                      </Select>
                      <Select
                        value={u.status}
                        onValueChange={(status) => updateStatus.mutate({ id: u.id, status })}
                      >
                        <SelectTrigger className="w-[100px] h-8 text-xs" data-testid={`select-status-${u.id}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="student">Student</SelectItem>
                          <SelectItem value="alumni">Alumni</SelectItem>
                        </SelectContent>
                      </Select>
                      <Select
                        value={u.organizationId || "none"}
                        onValueChange={(orgId) => updateOrg.mutate({ id: u.id, organizationId: orgId === "none" ? null : orgId })}
                      >
                        <SelectTrigger className="w-[160px] h-8 text-xs" data-testid={`select-org-${u.id}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">No Organization</SelectItem>
                          {(allOrgs || []).map((org) => (
                            <SelectItem key={org.id} value={org.id}>{org.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8"
                        onClick={() => setMembershipUser(u)}
                        data-testid={`button-chapters-${u.id}`}
                        title="Manage chapter memberships"
                      >
                        <Link2 className="w-4 h-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-destructive"
                        onClick={() => setDeleteConfirm(u)}
                        disabled={u.id === user?.id}
                        data-testid={`button-delete-${u.id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="organizations" className="space-y-4 mt-6">
          <div className="space-y-3">
            {analytics?.orgStats.map((org) => {
              const fullOrg = allOrgs?.find((o) => o.id === org.id);
              const parentOrg = fullOrg?.parentOrganizationId
                ? allOrgs?.find((o) => o.id === fullOrg.parentOrganizationId)
                : null;
              const enterpriseOrgs = (allOrgs || []).filter(
                (o) => o.tier === "enterprise" && o.id !== org.id
              );

              return (
                <Card key={org.id} data-testid={`org-card-${org.id}`}>
                  <CardContent className="p-5">
                    <div className="flex items-start gap-4">
                      <div className="flex-shrink-0">
                        {org.logo ? (
                          <img src={org.logo} alt={org.name} className="w-14 h-14 rounded-lg object-cover" />
                        ) : (
                          <div className="w-14 h-14 rounded-lg bg-primary/10 flex items-center justify-center">
                            <Building2 className="w-7 h-7 text-primary" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold text-lg">{org.name}</h3>
                          <Badge variant={org.isActive ? "default" : "secondary"}>{org.isActive ? "Active" : "Inactive"}</Badge>
                          <Badge variant={getTierBadgeVariant(org.tier)} data-testid={`badge-tier-${org.id}`}>
                            {org.tier === "enterprise" && <Crown className="w-3 h-3 mr-1" />}
                            {org.tier === "professional" && <Sparkles className="w-3 h-3 mr-1" />}
                            {getTierLabel(org.tier)}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">/{org.slug}</p>

                        {parentOrg && (
                          <p className="text-xs text-muted-foreground mt-1" data-testid={`text-parent-org-${org.id}`}>
                            Child of: {parentOrg.name}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-3 mt-3">
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-muted-foreground">Tier:</span>
                            <Select
                              value={org.tier}
                              onValueChange={(tier) => updateOrgTier.mutate({ id: org.id, tier })}
                            >
                              <SelectTrigger className="w-[150px] h-8 text-xs" data-testid={`select-tier-${org.id}`}>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="basic">Basic</SelectItem>
                                <SelectItem value="professional">Professional</SelectItem>
                                <SelectItem value="enterprise">Enterprise</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-muted-foreground">Billing:</span>
                            <Select
                              value={fullOrg?.billingInterval || "monthly"}
                              onValueChange={(billingInterval) => updateOrgTier.mutate({ id: org.id, tier: org.tier, billingInterval })}
                            >
                              <SelectTrigger className="w-[120px] h-8 text-xs" data-testid={`select-billing-${org.id}`}>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="monthly">Monthly</SelectItem>
                                <SelectItem value="annual">Annual (25% off)</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-xs text-muted-foreground">Parent:</span>
                            <Select
                              value={fullOrg?.parentOrganizationId || "none"}
                              onValueChange={(val) =>
                                updateOrgParent.mutate({
                                  id: org.id,
                                  parentOrganizationId: val === "none" ? null : val,
                                })
                              }
                            >
                              <SelectTrigger className="w-[180px] h-8 text-xs" data-testid={`select-parent-${org.id}`}>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none">No Parent</SelectItem>
                                {enterpriseOrgs.map((eo) => (
                                  <SelectItem key={eo.id} value={eo.id}>
                                    {eo.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 mt-3">
                          <div className="text-center p-2 rounded-md bg-muted/50">
                            <p className="text-lg font-bold">{org.memberCount}</p>
                            <p className="text-xs text-muted-foreground">Members</p>
                          </div>
                          <div className="text-center p-2 rounded-md bg-muted/50">
                            <p className="text-lg font-bold">{org.alumniCount}</p>
                            <p className="text-xs text-muted-foreground">Alumni</p>
                          </div>
                          <div className="text-center p-2 rounded-md bg-muted/50">
                            <p className="text-lg font-bold">{org.studentCount}</p>
                            <p className="text-xs text-muted-foreground">Students</p>
                          </div>
                          <div className="text-center p-2 rounded-md bg-muted/50">
                            <p className="text-lg font-bold">{org.postCount}</p>
                            <p className="text-xs text-muted-foreground">Posts</p>
                          </div>
                          <div className="text-center p-2 rounded-md bg-muted/50">
                            <p className="text-lg font-bold">{org.eventCount}</p>
                            <p className="text-xs text-muted-foreground">Events</p>
                          </div>
                          <div className="text-center p-2 rounded-md bg-muted/50">
                            <p className="text-lg font-bold">${(org.totalRevenue / 100).toLocaleString()}</p>
                            <p className="text-xs text-muted-foreground">Revenue</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
            {(!analytics?.orgStats || analytics.orgStats.length === 0) && (
              <Card>
                <CardContent className="p-8 text-center text-muted-foreground">
                  No organizations found
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="requests" className="space-y-6 mt-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <UserPlus className="w-5 h-5" />
                Join Requests
              </h2>
              <Select value={requestsOrgFilter} onValueChange={setRequestsOrgFilter}>
                <SelectTrigger className="w-[200px]" data-testid="select-requests-org-filter">
                  <SelectValue placeholder="Filter by org" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Organizations</SelectItem>
                  {(allOrgs || []).map((org) => (
                    <SelectItem key={org.id} value={org.id}>{org.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {filteredJoinRequests.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <UserPlus className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground" data-testid="text-no-requests">No join requests found</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {filteredJoinRequests.map((request: any) => (
                  <Card key={request.id} data-testid={`request-card-${request.id}`}>
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-10 w-10">
                            {request.user?.avatar && <AvatarImage src={request.user.avatar} />}
                            <AvatarFallback>
                              {request.user?.firstName?.[0]}{request.user?.lastName?.[0]}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium" data-testid={`text-request-name-${request.id}`}>
                              {request.user?.firstName} {request.user?.lastName}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {request.user?.email} &middot; @{request.user?.username}
                            </p>
                            <div className="flex items-center gap-2 mt-1">
                              <Badge variant="outline" className="text-xs">
                                <Building2 className="w-3 h-3 mr-1" />
                                {request.orgName}
                              </Badge>
                              <Badge variant={request.user?.status === "alumni" ? "default" : "secondary"} className="text-xs">
                                {request.user?.status === "alumni" ? "Alumni" : "Student"}
                              </Badge>
                              <span className="text-xs text-muted-foreground">
                                {new Date(request.requestedAt).toLocaleDateString()}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {request.status === "pending" ? (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-green-600 border-green-200 hover:bg-green-50 dark:hover:bg-green-950"
                                onClick={() => reviewRequest.mutate({ id: request.id, action: "approved" })}
                                disabled={reviewRequest.isPending}
                                data-testid={`button-approve-${request.id}`}
                              >
                                <Check className="w-4 h-4 mr-1" />
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-red-600 border-red-200 hover:bg-red-50 dark:hover:bg-red-950"
                                onClick={() => reviewRequest.mutate({ id: request.id, action: "rejected" })}
                                disabled={reviewRequest.isPending}
                                data-testid={`button-reject-${request.id}`}
                              >
                                <XCircle className="w-4 h-4 mr-1" />
                                Reject
                              </Button>
                            </>
                          ) : (
                            <Badge variant={request.status === "approved" ? "default" : "destructive"} data-testid={`badge-status-${request.id}`}>
                              {request.status === "approved" ? "Approved" : "Rejected"}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4 mt-8">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Link2 className="w-5 h-5" />
              Organization Invite Links
            </h2>
            <div className="space-y-3">
              {(allOrgs || []).map((org) => (
                <Card key={org.id} data-testid={`invite-card-${org.id}`}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {org.logo ? (
                          <img src={org.logo} alt={org.name} className="w-8 h-8 rounded-md object-cover" />
                        ) : (
                          <div className="w-8 h-8 rounded-md bg-primary/20 flex items-center justify-center">
                            <Building2 className="w-4 h-4 text-primary" />
                          </div>
                        )}
                        <div>
                          <p className="font-medium">{org.name}</p>
                          <p className="text-xs text-muted-foreground font-mono">
                            {org.inviteCode ? `${window.location.origin}/register?invite=${org.inviteCode}` : "No invite code generated"}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {org.inviteCode && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              navigator.clipboard.writeText(`${window.location.origin}/register?invite=${org.inviteCode}`);
                              toast({ title: "Invite link copied!" });
                            }}
                            data-testid={`button-copy-invite-${org.id}`}
                          >
                            <Copy className="w-4 h-4 mr-1" />
                            Copy
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => regenerateInvite.mutate(org.id)}
                          disabled={regenerateInvite.isPending}
                          data-testid={`button-regenerate-invite-${org.id}`}
                        >
                          <RefreshCw className="w-4 h-4 mr-1" />
                          {org.inviteCode ? "Regenerate" : "Generate"}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="emails" className="space-y-6 mt-6">
          {editingTemplate ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <Button variant="ghost" size="sm" onClick={() => setEditingTemplate(null)} data-testid="button-back-templates">
                  <ArrowLeft className="w-4 h-4 mr-1" />
                  Back
                </Button>
                <h2 className="text-lg font-semibold">{editingTemplate.name}</h2>
                <Badge variant={templateActive ? "default" : "secondary"} className="text-xs">
                  {templateActive ? "Active" : "Inactive"}
                </Badge>
              </div>

              <div className="flex gap-2 mb-4">
                <Button
                  variant={previewMode ? "outline" : "default"}
                  size="sm"
                  onClick={() => setPreviewMode(false)}
                  data-testid="button-edit-mode"
                >
                  <Pencil className="w-3.5 h-3.5 mr-1" />
                  Edit
                </Button>
                <Button
                  variant={previewMode ? "default" : "outline"}
                  size="sm"
                  onClick={() => setPreviewMode(true)}
                  data-testid="button-preview-mode"
                >
                  <Eye className="w-3.5 h-3.5 mr-1" />
                  Preview
                </Button>
              </div>

              {previewMode ? (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Eye className="w-4 h-4" />
                      Email Preview
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="border rounded-lg p-4 bg-white" data-testid="email-preview">
                      <p className="text-sm text-muted-foreground mb-2"><strong>Subject:</strong> {templateSubject}</p>
                      <hr className="my-3" />
                      <div
                        className="email-preview-content"
                        dangerouslySetInnerHTML={{
                          __html: `
                            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                              <div style="text-align: center; margin-bottom: 24px;">
                                <div style="display: inline-block; width: 48px; height: 48px; background-color: ${templateButtonColor}; border-radius: 8px; line-height: 48px; color: white; font-weight: bold; font-size: 18px;">LC</div>
                                <h1 style="margin: 12px 0 0; font-size: 20px; color: #111827;">${templateHeading}</h1>
                              </div>
                              <div style="background-color: #f9fafb; border-radius: 12px; padding: 24px; margin-bottom: 16px;">
                                ${templateBody}
                                ${templateButtonText ? `<div style="text-align: center; margin-top: 20px;">
                                  <span style="display: inline-block; background-color: ${templateButtonColor}; color: white; padding: 10px 24px; border-radius: 8px; font-weight: 600; font-size: 14px;">${templateButtonText}</span>
                                </div>` : ""}
                              </div>
                              <p style="font-size: 12px; color: #9ca3af; text-align: center;">&copy; ${new Date().getFullYear()} Legacy Connect. All rights reserved.</p>
                            </div>
                          `,
                        }}
                      />
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  <Card className="md:col-span-2">
                    <CardHeader>
                      <CardTitle className="text-sm">Template Settings</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2">
                          <Label htmlFor="tmpl-subject">Subject Line</Label>
                          <Input
                            id="tmpl-subject"
                            value={templateSubject}
                            onChange={(e) => setTemplateSubject(e.target.value)}
                            data-testid="input-template-subject"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="tmpl-heading">Email Heading</Label>
                          <Input
                            id="tmpl-heading"
                            value={templateHeading}
                            onChange={(e) => setTemplateHeading(e.target.value)}
                            data-testid="input-template-heading"
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="tmpl-body">Body Content (HTML)</Label>
                        <Textarea
                          id="tmpl-body"
                          value={templateBody}
                          onChange={(e) => setTemplateBody(e.target.value)}
                          rows={10}
                          className="font-mono text-sm"
                          data-testid="input-template-body"
                        />
                      </div>
                      <div className="grid gap-4 md:grid-cols-3">
                        <div className="space-y-2">
                          <Label htmlFor="tmpl-btn-text">Button Text</Label>
                          <Input
                            id="tmpl-btn-text"
                            value={templateButtonText}
                            onChange={(e) => setTemplateButtonText(e.target.value)}
                            placeholder="Leave empty for no button"
                            data-testid="input-template-button-text"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="tmpl-btn-color">Button Color</Label>
                          <div className="flex gap-2">
                            <input
                              type="color"
                              id="tmpl-btn-color"
                              value={templateButtonColor}
                              onChange={(e) => setTemplateButtonColor(e.target.value)}
                              className="w-10 h-10 rounded cursor-pointer border"
                              data-testid="input-template-button-color"
                            />
                            <Input
                              value={templateButtonColor}
                              onChange={(e) => setTemplateButtonColor(e.target.value)}
                              className="flex-1"
                              data-testid="input-template-button-color-text"
                            />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Label>Active</Label>
                          <div className="flex items-center gap-2 pt-2">
                            <Switch
                              checked={templateActive}
                              onCheckedChange={setTemplateActive}
                              data-testid="switch-template-active"
                            />
                            <span className="text-sm text-muted-foreground">{templateActive ? "Enabled" : "Disabled"}</span>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-sm">Available Variables</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="flex flex-wrap gap-1.5">
                        {getTemplateVariableHelp(editingTemplate.templateType).map((v) => (
                          <Badge key={v} variant="outline" className="font-mono text-xs cursor-pointer hover:bg-accent" onClick={() => navigator.clipboard.writeText(v)} data-testid={`variable-${v}`}>
                            {v}
                          </Badge>
                        ))}
                      </div>
                      <p className="text-xs text-muted-foreground mt-3">Click a variable to copy it. Paste into subject, heading, or body.</p>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-sm">Template Info</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Type</span>
                        <span className="font-mono">{editingTemplate.templateType}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Last Updated</span>
                        <span>{new Date(editingTemplate.updatedAt).toLocaleDateString()}</span>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}

              <div className="flex gap-2">
                <Button onClick={handleTemplateSave} disabled={updateTemplate.isPending} data-testid="button-save-template">
                  {updateTemplate.isPending ? "Saving..." : "Save Template"}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => sendTestEmail.mutate(editingTemplate.id)}
                  disabled={sendTestEmail.isPending}
                  data-testid="button-send-test-email"
                >
                  <Send className="w-4 h-4 mr-1" />
                  {sendTestEmail.isPending ? "Sending..." : "Send Test Email"}
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold flex items-center gap-2">
                    <Mail className="w-5 h-5" />
                    Email Templates
                  </h2>
                  <p className="text-sm text-muted-foreground mt-1">Manage the transactional emails sent by the platform</p>
                </div>
              </div>

              {emailTemplatesLoading ? (
                <div className="space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="h-20 bg-muted animate-pulse rounded-lg" />
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  {(emailTemplatesData || []).map((template) => (
                    <Card key={template.id} className="hover:border-primary/30 transition-colors cursor-pointer" onClick={() => openTemplateEditor(template)} data-testid={`template-card-${template.templateType}`}>
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <span className="text-2xl">{getTemplateTypeIcon(template.templateType)}</span>
                            <div>
                              <div className="flex items-center gap-2">
                                <p className="font-medium" data-testid={`text-template-name-${template.templateType}`}>{template.name}</p>
                                <Badge variant={template.isActive ? "default" : "secondary"} className="text-[10px]">
                                  {template.isActive ? "Active" : "Inactive"}
                                </Badge>
                              </div>
                              <p className="text-sm text-muted-foreground mt-0.5 font-mono">{template.subject}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-muted-foreground">
                              Updated {new Date(template.updatedAt).toLocaleDateString()}
                            </span>
                            <Button variant="ghost" size="sm" data-testid={`button-edit-template-${template.templateType}`}>
                              <Pencil className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                  {(!emailTemplatesData || emailTemplatesData.length === 0) && (
                    <p className="text-muted-foreground text-center py-8">No email templates found</p>
                  )}
                </div>
              )}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-destructive" />
              Delete User
            </DialogTitle>
          </DialogHeader>
          {deleteConfirm && (
            <div className="space-y-4">
              <p className="text-sm">
                Are you sure you want to delete <strong>{deleteConfirm.firstName} {deleteConfirm.lastName}</strong> (@{deleteConfirm.username})?
                This will permanently remove their account and all associated data (posts, comments, messages, donations).
              </p>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setDeleteConfirm(null)} data-testid="button-cancel-delete">
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => deleteUser.mutate(deleteConfirm.id)}
                  disabled={deleteUser.isPending}
                  data-testid="button-confirm-delete"
                >
                  {deleteUser.isPending ? "Deleting..." : "Delete User"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!membershipUser} onOpenChange={() => { setMembershipUser(null); setAddChapterOrgId(""); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2" data-testid="text-membership-title">
              <Link2 className="w-5 h-5 text-primary" />
              Manage Chapter Memberships
            </DialogTitle>
          </DialogHeader>
          {membershipUser && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                <Avatar className="h-10 w-10">
                  {membershipUser.avatar && <AvatarImage src={membershipUser.avatar} />}
                  <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                    {membershipUser.firstName?.[0]}{membershipUser.lastName?.[0]}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-medium text-sm">{membershipUser.firstName} {membershipUser.lastName}</p>
                  <p className="text-xs text-muted-foreground">@{membershipUser.username}</p>
                </div>
              </div>

              <div>
                <p className="text-sm font-medium mb-2">Primary Organization</p>
                <div className="flex items-center gap-2 p-2 rounded-md border bg-background">
                  <Building2 className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                  <span className="text-sm truncate">{getOrgName(membershipUser.organizationId)}</span>
                  <Badge variant="secondary" className="ml-auto text-[10px] flex-shrink-0">Primary</Badge>
                </div>
              </div>

              <div>
                <p className="text-sm font-medium mb-2">Additional Chapters</p>
                <div className="space-y-2">
                  {membershipUserOrgs && membershipUserOrgs.length > 0 ? (
                    membershipUserOrgs.map((uo) => (
                      <div key={uo.id} className="flex items-center gap-2 p-2 rounded-md border bg-background" data-testid={`membership-${uo.organizationId}`}>
                        <Building2 className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                        <span className="text-sm truncate">{uo.organization?.name || "Unknown"}</span>
                        <Badge variant="outline" className="text-[10px] flex-shrink-0">{uo.role}</Badge>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-6 w-6 ml-auto flex-shrink-0 text-destructive"
                          onClick={() => removeUserChapter.mutate({ userId: membershipUser.id, organizationId: uo.organizationId })}
                          disabled={removeUserChapter.isPending}
                          data-testid={`button-remove-chapter-${uo.organizationId}`}
                        >
                          <XIcon className="w-3 h-3" />
                        </Button>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-muted-foreground py-2" data-testid="text-no-additional-chapters">
                      No additional chapter memberships
                    </p>
                  )}
                </div>
              </div>

              <div>
                <p className="text-sm font-medium mb-2">Add to Chapter</p>
                <div className="flex gap-2">
                  <Select value={addChapterOrgId} onValueChange={setAddChapterOrgId}>
                    <SelectTrigger className="flex-1 h-9 text-sm" data-testid="select-add-chapter">
                      <SelectValue placeholder="Select organization..." />
                    </SelectTrigger>
                    <SelectContent>
                      {(allOrgs || [])
                        .filter((o) =>
                          o.id !== membershipUser.organizationId &&
                          !(membershipUserOrgs || []).some((uo) => uo.organizationId === o.id)
                        )
                        .map((org) => (
                          <SelectItem key={org.id} value={org.id}>{org.name}</SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                  <Button
                    size="sm"
                    className="h-9"
                    onClick={() => {
                      if (addChapterOrgId) {
                        addUserChapter.mutate({ userId: membershipUser.id, organizationId: addChapterOrgId });
                      }
                    }}
                    disabled={!addChapterOrgId || addUserChapter.isPending}
                    data-testid="button-add-chapter"
                  >
                    <Plus className="w-4 h-4 mr-1" />
                    Add
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
