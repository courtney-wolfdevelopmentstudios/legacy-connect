import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, apiUpload, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useTierAccess } from "@/hooks/use-tier";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Switch as ToggleSwitch } from "@/components/ui/switch";
import {
  Settings, Upload, Building2, Palette, Users, Copy, Check, Link2,
  RefreshCw, Crown, Sparkles, Lock, MapPin, RotateCcw
} from "lucide-react";
import type { Organization } from "@shared/schema";

export default function OrgSettingsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { canAccessBranding, org } = useTierAccess();
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#3B82F6");
  const [secondaryColor, setSecondaryColor] = useState("#1E40AF");
  const [useStockColors, setUseStockColors] = useState(true);

  const { data: organization, isLoading } = useQuery<Organization>({
    queryKey: ["/api/organizations", user?.organizationId],
    enabled: !!user?.organizationId,
  });

  useEffect(() => {
    if (organization) {
      setName(organization.name);
      setDescription(organization.description || "");
      setAddress(organization.address || "");
      setPrimaryColor(organization.primaryColor || "#3B82F6");
      setSecondaryColor(organization.secondaryColor || "#1E40AF");
      setUseStockColors(organization.useStockColors !== false);
    }
  }, [organization]);

  const canBrand = canAccessBranding();

  const updateOrg = useMutation({
    mutationFn: (data: Record<string, string | null>) =>
      apiRequest("PATCH", `/api/organizations/${user!.organizationId}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", user?.organizationId] });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      toast({ title: "Organization updated" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const uploadLogo = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("logo", file);
      const res = await apiUpload(`/api/organizations/${user!.organizationId}/logo`, formData);
      return res.json();
    },
    onSuccess: () => {
      if (logoInputRef.current) logoInputRef.current.value = "";
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", user?.organizationId] });
      toast({ title: "Logo updated" });
    },
    onError: () => {
      if (logoInputRef.current) logoInputRef.current.value = "";
      toast({ title: "Failed to upload logo", variant: "destructive" });
    },
  });

  const regenerateInvite = useMutation({
    mutationFn: () =>
      apiRequest("POST", `/api/organizations/${user!.organizationId}/regenerate-invite`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", user?.organizationId] });
      toast({ title: "Invite link regenerated" });
    },
    onError: () => toast({ title: "Failed to regenerate invite", variant: "destructive" }),
  });

  const handleSave = () => {
    const updates: Record<string, string | null> = {};
    if (name !== organization?.name) updates.name = name;
    if (description !== (organization?.description || "")) updates.description = description || null;
    if (address !== (organization?.address || "")) updates.address = address || null;
    if (canBrand) {
      if (primaryColor !== organization?.primaryColor) updates.primaryColor = primaryColor;
      if (secondaryColor !== organization?.secondaryColor) updates.secondaryColor = secondaryColor;
      if (useStockColors !== (organization?.useStockColors !== false)) (updates as any).useStockColors = useStockColors;
    }
    if (Object.keys(updates).length === 0) {
      toast({ title: "No changes to save" });
      return;
    }
    updateOrg.mutate(updates);
  };

  const copyInviteLink = () => {
    if (organization?.inviteCode) {
      const link = `${window.location.origin}/register?invite=${organization.inviteCode}`;
      navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast({ title: "Invite link copied" });
    }
  };

  const tierLabel = organization?.tier === "enterprise" ? "Enterprise" : organization?.tier === "professional" ? "Professional" : "Basic";

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto p-6 space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
          <Settings className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-org-settings-title">Organization Settings</h1>
          <p className="text-sm text-muted-foreground">Manage your organization's profile and settings</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Building2 className="w-4 h-4" />
            General Information
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start gap-6">
            <div className="flex-shrink-0 space-y-2">
              <Label className="text-xs text-muted-foreground">Logo</Label>
              <div className="relative">
                <Avatar className="h-20 w-20 rounded-lg">
                  {organization?.logo && <AvatarImage src={organization.logo} alt={organization.name} className="object-cover" />}
                  <AvatarFallback className="rounded-lg bg-primary/10 text-primary text-lg font-bold">
                    {organization?.name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                {canBrand && (
                  <>
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="hidden"
                      data-testid="input-org-logo-upload"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) uploadLogo.mutate(file);
                      }}
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      className="mt-2 w-full text-xs"
                      onClick={() => logoInputRef.current?.click()}
                      disabled={uploadLogo.isPending}
                      data-testid="button-change-logo"
                    >
                      <Upload className="w-3 h-3 mr-1" />
                      {uploadLogo.isPending ? "Uploading..." : "Change"}
                    </Button>
                  </>
                )}
                {!canBrand && (
                  <div className="mt-2 flex items-center gap-1 text-[10px] text-muted-foreground">
                    <Lock className="w-3 h-3" />
                    Pro+ required
                  </div>
                )}
              </div>
            </div>
            <div className="flex-1 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="org-name">Organization Name</Label>
                <Input
                  id="org-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  data-testid="input-org-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="org-description">Description</Label>
                <Textarea
                  id="org-description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe your organization..."
                  rows={3}
                  data-testid="input-org-description"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="org-address" className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  Address
                </Label>
                <Input
                  id="org-address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="123 Main St, City, State 12345"
                  data-testid="input-org-address"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Badge variant="secondary" className="text-xs">
              {organization?.tier === "enterprise" && <Crown className="w-3 h-3 mr-1" />}
              {organization?.tier === "professional" && <Sparkles className="w-3 h-3 mr-1" />}
              {tierLabel}
            </Badge>
            <Badge variant={organization?.isActive ? "default" : "secondary"} className="text-xs">
              {organization?.isActive ? "Active" : "Inactive"}
            </Badge>
            <span className="text-xs text-muted-foreground">Slug: {organization?.slug}</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Palette className="w-4 h-4" />
            Branding
            {!canBrand && <Badge variant="outline" className="text-[10px] ml-auto"><Lock className="w-2.5 h-2.5 mr-0.5" />Professional+</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {canBrand ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-lg border p-3">
                <div className="space-y-0.5">
                  <Label htmlFor="use-stock-colors" className="text-sm font-medium">Use stock colors</Label>
                  <p className="text-xs text-muted-foreground">
                    {useStockColors ? "Using the default platform colors" : "Using your custom branding colors"}
                  </p>
                </div>
                <ToggleSwitch
                  id="use-stock-colors"
                  checked={useStockColors}
                  onCheckedChange={setUseStockColors}
                  data-testid="toggle-stock-colors"
                />
              </div>

              <div className={useStockColors ? "opacity-50 pointer-events-none" : ""}>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="primary-color">Primary Color</Label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        id="primary-color"
                        value={primaryColor}
                        onChange={(e) => setPrimaryColor(e.target.value)}
                        className="w-10 h-10 rounded border cursor-pointer"
                        data-testid="input-primary-color"
                      />
                      <Input
                        value={primaryColor}
                        onChange={(e) => setPrimaryColor(e.target.value)}
                        className="flex-1 font-mono text-sm"
                        data-testid="input-primary-color-text"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="secondary-color">Secondary Color</Label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        id="secondary-color"
                        value={secondaryColor}
                        onChange={(e) => setSecondaryColor(e.target.value)}
                        className="w-10 h-10 rounded border cursor-pointer"
                        data-testid="input-secondary-color"
                      />
                      <Input
                        value={secondaryColor}
                        onChange={(e) => setSecondaryColor(e.target.value)}
                        className="flex-1 font-mono text-sm"
                        data-testid="input-secondary-color-text"
                      />
                    </div>
                  </div>
                  <div className="col-span-2">
                    <Label className="text-xs text-muted-foreground">Preview</Label>
                    <div className="flex gap-2 mt-1">
                      <div className="h-8 flex-1 rounded" style={{ backgroundColor: primaryColor }} />
                      <div className="h-8 flex-1 rounded" style={{ backgroundColor: secondaryColor }} />
                    </div>
                  </div>
                  {!useStockColors && (
                    <div className="col-span-2">
                      <p className="text-xs text-muted-foreground">
                        These colors will be applied to buttons, sidebar accents, links, and other interactive elements across the platform for your organization's members.
                      </p>
                    </div>
                  )}
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="text-xs"
                onClick={() => {
                  setPrimaryColor("#3B82F6");
                  setSecondaryColor("#1E40AF");
                }}
                disabled={useStockColors}
                data-testid="button-reset-colors"
              >
                <RotateCcw className="w-3 h-3 mr-1" />
                Reset to defaults
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground py-2">
              Upgrade to Professional or Enterprise tier to customize your organization's branding colors.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Link2 className="w-4 h-4" />
            Invite Link
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {organization?.inviteCode ? (
            <div className="flex items-center gap-2">
              <Input
                readOnly
                value={`${window.location.origin}/register?invite=${organization.inviteCode}`}
                className="font-mono text-xs"
                data-testid="input-invite-link"
              />
              <Button
                size="icon"
                variant="outline"
                onClick={copyInviteLink}
                data-testid="button-copy-invite"
              >
                {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
              </Button>
              <Button
                size="icon"
                variant="outline"
                onClick={() => regenerateInvite.mutate()}
                disabled={regenerateInvite.isPending}
                data-testid="button-regenerate-invite"
              >
                <RefreshCw className={`w-4 h-4 ${regenerateInvite.isPending ? "animate-spin" : ""}`} />
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <p className="text-sm text-muted-foreground">No invite link generated yet</p>
              <Button
                size="sm"
                onClick={() => regenerateInvite.mutate()}
                disabled={regenerateInvite.isPending}
                data-testid="button-generate-invite"
              >
                Generate Invite Link
              </Button>
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            Share this link with new members to invite them to your organization. Regenerating creates a new link and invalidates the old one.
          </p>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3 pt-2">
        <Button
          variant="outline"
          onClick={() => {
            if (organization) {
              setName(organization.name);
              setDescription(organization.description || "");
              setAddress(organization.address || "");
              setPrimaryColor(organization.primaryColor || "#3B82F6");
              setSecondaryColor(organization.secondaryColor || "#1E40AF");
              setUseStockColors(organization.useStockColors !== false);
            }
          }}
          data-testid="button-reset-changes"
        >
          Reset
        </Button>
        <Button
          onClick={handleSave}
          disabled={updateOrg.isPending}
          data-testid="button-save-org-settings"
        >
          {updateOrg.isPending ? "Saving..." : "Save Changes"}
        </Button>
      </div>
    </div>
  );
}
