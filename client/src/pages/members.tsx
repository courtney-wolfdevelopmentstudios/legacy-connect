import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, GraduationCap, MapPin, Briefcase, Grid, List, UserCheck } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Link } from "wouter";
import type { User } from "@shared/schema";

function MemberCard({ member, layout }: { member: User; layout: "grid" | "list" }) {
  const initials = `${member.firstName?.[0] || ""}${member.lastName?.[0] || ""}`;
  const roleLabel = member.role === "president" ? "President" : member.role === "vice_president" ? "Vice President" : member.role === "treasurer" ? "Treasurer" : member.role === "secretary" ? "Secretary" : "";

  if (layout === "list") {
    return (
      <Link href={`/profile/${member.id}`}>
        <Card className="hover-elevate cursor-pointer" data-testid={`card-member-${member.id}`}>
          <CardContent className="p-4 flex items-center gap-4">
            <Avatar className="h-12 w-12">
              <AvatarFallback className="bg-primary/10 text-primary font-semibold">{initials}</AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-semibold text-sm">{member.firstName} {member.lastName}</p>
                {roleLabel && <Badge variant="secondary" className="text-xs">{roleLabel}</Badge>}
                {member.isMentorAvailable && <Badge className="text-xs">Mentor</Badge>}
              </div>
              <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1 flex-wrap">
                {member.major && <span className="flex items-center gap-1"><GraduationCap className="w-3 h-3" />{member.major}</span>}
                {member.location && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{member.location}</span>}
              </div>
            </div>
            <Badge variant={member.status === "alumni" ? "default" : "outline"} className="text-xs capitalize flex-shrink-0">
              {member.status}
            </Badge>
          </CardContent>
        </Card>
      </Link>
    );
  }

  return (
    <Link href={`/profile/${member.id}`}>
      <Card className="hover-elevate cursor-pointer h-full" data-testid={`card-member-${member.id}`}>
        <CardContent className="p-5 text-center">
          <Avatar className="h-16 w-16 mx-auto mb-3">
            <AvatarFallback className="bg-primary/10 text-primary text-lg font-semibold">{initials}</AvatarFallback>
          </Avatar>
          <p className="font-semibold text-sm mb-1">{member.firstName} {member.lastName}</p>
          {member.title && (
            <p className="text-xs text-muted-foreground mb-2">{member.title}</p>
          )}
          <div className="flex flex-col items-center gap-1.5">
            {roleLabel && <Badge variant="secondary" className="text-xs">{roleLabel}</Badge>}
            <Badge variant={member.status === "alumni" ? "default" : "outline"} className="text-xs capitalize">{member.status}</Badge>
            {member.isMentorAvailable && (
              <Badge className="text-xs">
                <UserCheck className="w-3 h-3 mr-1" />Mentor
              </Badge>
            )}
          </div>
          {member.major && (
            <p className="text-xs text-muted-foreground mt-3 flex items-center justify-center gap-1">
              <GraduationCap className="w-3 h-3" />{member.major}
            </p>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}

export default function MembersPage() {
  const { user } = useAuth();
  const orgId = user?.organizationId;
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [layout, setLayout] = useState<"grid" | "list">("grid");

  const { data: members, isLoading } = useQuery<User[]>({
    queryKey: ["/api/organizations", orgId, "members"],
    enabled: !!orgId,
  });

  const filtered = useMemo(() => {
    if (!members) return [];
    return members.filter((m) => {
      const matchesSearch = `${m.firstName} ${m.lastName} ${m.major || ""}`.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === "all" || m.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [members, search, statusFilter]);

  const officers = filtered.filter((m) => ["president", "vice_president", "secretary", "treasurer"].includes(m.role));
  const regularMembers = filtered.filter((m) => !["president", "vice_president", "secretary", "treasurer"].includes(m.role));

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold" data-testid="text-members-title">Member Directory</h1>
        <p className="text-muted-foreground text-sm">{filtered.length} members</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search members..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
            data-testid="input-search-members"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-40" data-testid="select-status-filter">
            <SelectValue placeholder="Filter" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Members</SelectItem>
            <SelectItem value="student">Students</SelectItem>
            <SelectItem value="alumni">Alumni</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex gap-1">
          <Button
            size="icon"
            variant={layout === "grid" ? "default" : "ghost"}
            onClick={() => setLayout("grid")}
            data-testid="button-grid-view"
          >
            <Grid className="w-4 h-4" />
          </Button>
          <Button
            size="icon"
            variant={layout === "list" ? "default" : "ghost"}
            onClick={() => setLayout("list")}
            data-testid="button-list-view"
          >
            <List className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className={layout === "grid" ? "grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4" : "space-y-3"}>
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i}>
              <CardContent className="p-5">
                <div className="flex flex-col items-center gap-3">
                  <Skeleton className="h-16 w-16 rounded-full" />
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-3 w-16" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          {officers.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold mb-4" data-testid="text-officers-section">Leadership</h2>
              <div className={layout === "grid" ? "grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4" : "space-y-3"}>
                {officers.map((m) => (
                  <MemberCard key={m.id} member={m} layout={layout} />
                ))}
              </div>
            </div>
          )}
          {regularMembers.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold mb-4" data-testid="text-members-section">Members</h2>
              <div className={layout === "grid" ? "grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4" : "space-y-3"}>
                {regularMembers.map((m) => (
                  <MemberCard key={m.id} member={m} layout={layout} />
                ))}
              </div>
            </div>
          )}
          {filtered.length === 0 && (
            <Card>
              <CardContent className="p-8 text-center">
                <p className="text-muted-foreground" data-testid="text-no-members">No members found.</p>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
