import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { UserPlus, Check, XCircle, Link2, Copy, RefreshCw, Building2, Shield } from "lucide-react";
import type { Organization } from "@shared/schema";

export default function JoinRequestsPage() {
  const { user } = useAuth();
  const { toast } = useToast();

  const { data: org } = useQuery<Organization>({
    queryKey: ["/api/organizations", user?.organizationId],
    enabled: !!user?.organizationId,
    staleTime: 0,
  });

  const { data: requests, isLoading } = useQuery<any[]>({
    queryKey: ["/api/organizations", user?.organizationId, "requests"],
    enabled: !!user?.organizationId,
    staleTime: 0,
    refetchOnMount: "always",
  });

  const reviewRequest = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "approved" | "rejected" }) =>
      apiRequest("PATCH", `/api/organizations/requests/${id}`, { action }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", user?.organizationId, "requests"] });
      toast({ title: "Request reviewed successfully" });
    },
    onError: () => toast({ title: "Failed to review request", variant: "destructive" }),
  });

  const regenerateInvite = useMutation({
    mutationFn: (orgId: string) => apiRequest("POST", `/api/organizations/${orgId}/regenerate-invite`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", user?.organizationId] });
      toast({ title: "Invite link regenerated" });
    },
    onError: () => toast({ title: "Failed to regenerate invite link", variant: "destructive" }),
  });

  if (!user || (user.role !== "admin" && user.role !== "super_admin")) {
    return (
      <div className="max-w-4xl mx-auto p-4 sm:p-6">
        <Card>
          <CardContent className="py-12 text-center">
            <Shield className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">Only organization admins can view this page</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const pendingRequests = (requests || []).filter(r => r.status === "pending");
  const reviewedRequests = (requests || []).filter(r => r.status !== "pending");

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-8">
      <div>
        <div className="flex items-center gap-2">
          <UserPlus className="w-6 h-6 text-primary" />
          <h1 className="text-2xl font-bold" data-testid="text-join-requests-title">Join Requests</h1>
        </div>
        <p className="text-muted-foreground mt-1">Manage membership requests for {org?.name || "your organization"}</p>
      </div>

      {org && (
        <Card data-testid="invite-link-card">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <Link2 className="w-5 h-5 text-primary shrink-0" />
                <div className="min-w-0">
                  <p className="font-medium text-sm">Invite Link</p>
                  <p className="text-xs text-muted-foreground font-mono break-all">
                    {org.inviteCode ? `${window.location.origin}/register?invite=${org.inviteCode}` : "No invite code generated"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {org.inviteCode && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard.writeText(`${window.location.origin}/register?invite=${org.inviteCode}`);
                      toast({ title: "Invite link copied!" });
                    }}
                    data-testid="button-copy-invite"
                  >
                    <Copy className="w-4 h-4 mr-1" />
                    Copy Link
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => regenerateInvite.mutate(org.id)}
                  disabled={regenerateInvite.isPending}
                  data-testid="button-regenerate-invite"
                >
                  <RefreshCw className="w-4 h-4 mr-1" />
                  {org.inviteCode ? "Regenerate" : "Generate"}
                </Button>
              </div>
            </div>
            {org.inviteCode && (
              <div className="flex items-center justify-between bg-muted/50 rounded-md px-3 py-2">
                <div>
                  <p className="text-xs text-muted-foreground">Invite Code</p>
                  <p className="font-mono text-sm font-medium" data-testid="text-invite-code">{org.inviteCode}</p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    navigator.clipboard.writeText(org.inviteCode!);
                    toast({ title: "Invite code copied!" });
                  }}
                  data-testid="button-copy-code"
                >
                  <Copy className="w-4 h-4 mr-1" />
                  Copy Code
                </Button>
              </div>
            )}
            {org.inviteCode && (
              <p className="text-xs text-muted-foreground">
                Share the link for new user registration, or share the code for existing users to join from their feed page.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <div className="space-y-4">
        <h2 className="text-lg font-semibold">Pending ({pendingRequests.length})</h2>
        {pendingRequests.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center">
              <p className="text-muted-foreground" data-testid="text-no-pending">No pending requests</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {pendingRequests.map((request: any) => (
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
                        <p className="font-medium">{request.user?.firstName} {request.user?.lastName}</p>
                        <p className="text-sm text-muted-foreground">{request.user?.email}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant={request.user?.status === "alumni" ? "default" : "secondary"} className="text-xs">
                            {request.user?.status === "alumni" ? "Alumni" : "Student"}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            Requested {new Date(request.requestedAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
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
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {reviewedRequests.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Previously Reviewed</h2>
          <div className="space-y-3">
            {reviewedRequests.map((request: any) => (
              <Card key={request.id} className="opacity-75" data-testid={`reviewed-request-${request.id}`}>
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
                        <p className="font-medium">{request.user?.firstName} {request.user?.lastName}</p>
                        <p className="text-sm text-muted-foreground">{request.user?.email}</p>
                      </div>
                    </div>
                    <Badge variant={request.status === "approved" ? "default" : "destructive"}>
                      {request.status === "approved" ? "Approved" : "Rejected"}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
