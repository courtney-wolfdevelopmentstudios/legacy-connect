import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useTierAccess } from "@/hooks/use-tier";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useLocation } from "wouter";
import {
  Users,
  Building2,
  DollarSign,
  Newspaper,
  Calendar,
  TrendingUp,
  ArrowRight,
  Lock,
} from "lucide-react";
import type { Organization } from "@shared/schema";

interface RollupAnalytics {
  totals: {
    totalMembers: number;
    totalPosts: number;
    totalEvents: number;
    totalDonations: number;
    totalRevenue: number;
  };
  chapters: {
    organizationId: string;
    organizationName: string;
    memberCount: number;
    postCount: number;
    eventCount: number;
    donationCount: number;
    totalRevenue: number;
  }[];
}

function StatCard({
  title,
  value,
  icon: Icon,
}: {
  title: string;
  value: string | number;
  icon: any;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground font-medium">{title}</p>
            <p
              className="text-2xl font-bold"
              data-testid={`stat-${title.toLowerCase().replace(/\s+/g, "-")}`}
            >
              {value}
            </p>
          </div>
          <div className="p-2 rounded-md bg-primary/10">
            <Icon className="w-4 h-4 text-primary" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ChapterCard({
  chapter,
  onSwitch,
}: {
  chapter: RollupAnalytics["chapters"][0];
  onSwitch: (orgId: string) => void;
}) {
  return (
    <Card className="hover-elevate" data-testid={`card-chapter-${chapter.organizationId}`}>
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="font-semibold text-sm truncate" data-testid={`text-chapter-name-${chapter.organizationId}`}>
            {chapter.organizationName}
          </h3>
          <Button
            size="icon"
            variant="ghost"
            data-testid={`button-view-chapter-${chapter.organizationId}`}
            onClick={() => onSwitch(chapter.organizationId)}
          >
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Users className="w-3 h-3" />
              <span className="text-xs">Members</span>
            </div>
            <p className="text-sm font-semibold" data-testid={`text-members-${chapter.organizationId}`}>
              {chapter.memberCount}
            </p>
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Newspaper className="w-3 h-3" />
              <span className="text-xs">Posts</span>
            </div>
            <p className="text-sm font-semibold" data-testid={`text-posts-${chapter.organizationId}`}>
              {chapter.postCount}
            </p>
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Calendar className="w-3 h-3" />
              <span className="text-xs">Events</span>
            </div>
            <p className="text-sm font-semibold" data-testid={`text-events-${chapter.organizationId}`}>
              {chapter.eventCount}
            </p>
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <DollarSign className="w-3 h-3" />
              <span className="text-xs">Revenue</span>
            </div>
            <p className="text-sm font-semibold" data-testid={`text-revenue-${chapter.organizationId}`}>
              ${(chapter.totalRevenue / 100).toLocaleString()}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function EnterprisePage() {
  const { user } = useAuth();
  const { isEnterprise, org, primaryOrgId, primaryOrg } = useTierAccess();
  const [, setLocation] = useLocation();

  const { data: rollup, isLoading: rollupLoading } = useQuery<RollupAnalytics>({
    queryKey: ["/api/organizations", primaryOrgId, "rollup", "analytics"],
    enabled: !!primaryOrgId && isEnterprise(),
  });

  const { data: children, isLoading: childrenLoading } = useQuery<Organization[]>({
    queryKey: ["/api/organizations", primaryOrgId, "children"],
    enabled: !!primaryOrgId && isEnterprise(),
  });

  const switchChapter = useMutation({
    mutationFn: (organizationId: string) => apiRequest("POST", "/api/users/switch-chapter", { organizationId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      queryClient.invalidateQueries();
      setLocation("/feed");
    },
  });

  if (!isEnterprise()) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center">
        <div className="p-4 rounded-md bg-muted mb-4">
          <Lock className="w-8 h-8 text-muted-foreground" />
        </div>
        <h2 className="text-xl font-bold mb-2" data-testid="text-upgrade-title">
          Enterprise Feature
        </h2>
        <p className="text-muted-foreground max-w-md" data-testid="text-upgrade-message">
          The Enterprise Dashboard with multi-chapter rollup analytics is available on
          the Enterprise plan. Contact your administrator to upgrade.
        </p>
      </div>
    );
  }

  if (rollupLoading || childrenLoading) {
    return (
      <div className="p-6 space-y-6 max-w-6xl mx-auto">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      </div>
    );
  }

  const totals = rollup?.totals || {
    totalMembers: 0,
    totalPosts: 0,
    totalEvents: 0,
    totalDonations: 0,
    totalRevenue: 0,
  };

  const chapters = rollup?.chapters || [];

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold" data-testid="text-enterprise-title">
          Enterprise Dashboard
        </h1>
        <p className="text-sm text-muted-foreground mt-1" data-testid="text-enterprise-subtitle">
          Rollup analytics across {primaryOrg?.name || "your organization"} and all child chapters
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Total Members"
          value={totals.totalMembers}
          icon={Users}
        />
        <StatCard
          title="Total Posts"
          value={totals.totalPosts}
          icon={Newspaper}
        />
        <StatCard
          title="Total Events"
          value={totals.totalEvents}
          icon={Calendar}
        />
        <StatCard
          title="Total Donations"
          value={totals.totalDonations}
          icon={TrendingUp}
        />
        <StatCard
          title="Total Revenue"
          value={`$${(totals.totalRevenue / 100).toLocaleString()}`}
          icon={DollarSign}
        />
      </div>

      <div>
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <h2 className="text-lg font-semibold" data-testid="text-chapters-heading">
            Chapters
          </h2>
          <Badge variant="secondary" data-testid="badge-chapter-count">
            {chapters.length}
          </Badge>
        </div>

        {chapters.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <Building2 className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm text-muted-foreground" data-testid="text-no-chapters">
                No child chapters have been added yet. Contact a super admin to
                add child chapters to your enterprise organization.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {chapters.map((chapter) => (
              <ChapterCard key={chapter.organizationId} chapter={chapter} onSwitch={(orgId) => switchChapter.mutate(orgId)} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
