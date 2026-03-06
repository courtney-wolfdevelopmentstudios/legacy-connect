import { useState, useRef } from "react";
import { useLocation, Link } from "wouter";
import { Home, Users, Calendar, MessageSquare, Heart, User, LogOut, Newspaper, Sun, Moon, Camera, Edit, Check, X, Shield, Building2, ChevronsUpDown, UserPlus, Headphones, Settings } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { useAuth, useLogout } from "@/hooks/use-auth";
import { useTheme } from "@/components/theme-provider";
import { useTierAccess } from "@/hooks/use-tier";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, apiUpload, queryClient } from "@/lib/queryClient";
import type { Organization } from "@shared/schema";

const baseNavItems = [
  { title: "Feed", url: "/feed", icon: Newspaper },
  { title: "Members", url: "/members", icon: Users },
  { title: "Events", url: "/events", icon: Calendar },
  { title: "Messages", url: "/messages", icon: MessageSquare },
  { title: "Profile", url: "/profile", icon: User },
];

export function AppSidebar() {
  const [location] = useLocation();
  const { user } = useAuth();
  const logout = useLogout();
  const { theme, toggleTheme } = useTheme();
  const [editingName, setEditingName] = useState(false);
  const [newName, setNewName] = useState("");
  const logoInputRef = useRef<HTMLInputElement>(null);

  const { canAccessEvents, canAccessGiving, canAccessBranding, isEnterprise, org, primaryOrg, activeOrgId, primaryOrgId } = useTierAccess();

  const { data: childOrgs } = useQuery<Organization[]>({
    queryKey: ["/api/organizations", primaryOrgId, "children"],
    enabled: !!primaryOrgId && isEnterprise(),
  });

  const switchChapter = useMutation({
    mutationFn: (organizationId: string) => apiRequest("POST", "/api/users/switch-chapter", { organizationId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      queryClient.invalidateQueries();
    },
  });

  const allChapters = [
    ...(primaryOrg ? [{ id: primaryOrg.id, name: primaryOrg.name, isPrimary: true }] : []),
    ...(childOrgs?.map(child => ({
      id: child.id,
      name: child.name,
      isPrimary: false,
    })) || []),
  ];

  const isAdmin = user?.role === "admin" || user?.role === "super_admin";
  const canBrand = canAccessBranding();

  const updateName = useMutation({
    mutationFn: (name: string) => apiRequest("PATCH", `/api/organizations/${user!.organizationId}`, { name }),
    onSuccess: () => {
      setEditingName(false);
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", user?.organizationId] });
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
    },
    onError: () => {
      if (logoInputRef.current) logoInputRef.current.value = "";
    },
  });

  const isSuperAdmin = user?.role === "super_admin";

  let navItems = [...baseNavItems];

  if (!canAccessEvents()) {
    navItems = navItems.filter((item) => item.title !== "Events");
  }

  if (user?.status === "alumni" && canAccessGiving()) {
    const profileIdx = navItems.findIndex((item) => item.title === "Profile");
    navItems.splice(profileIdx, 0, { title: "Giving", url: "/giving", icon: Heart });
  }

  if (isEnterprise()) {
    navItems.push({ title: "Enterprise", url: "/enterprise", icon: Building2 });
  }

  if (isAdmin) {
    navItems.push({ title: "Org Settings", url: "/org-settings", icon: Settings });
    navItems.push({ title: "Support", url: "/support", icon: Headphones });
  }

  if (isAdmin && !isSuperAdmin) {
    navItems.push({ title: "Join Requests", url: "/join-requests", icon: UserPlus });
  }

  if (isSuperAdmin) {
    navItems.push({ title: "Admin", url: "/admin", icon: Shield });
  }

  const initials = user
    ? `${user.firstName?.[0] || ""}${user.lastName?.[0] || ""}`
    : "LC";

  const orgName = org?.name || "Legacy Connect";
  const orgInitials = orgName.split(" ").map((w: string) => w[0]).join("").slice(0, 2).toUpperCase();

  return (
    <Sidebar>
      <SidebarHeader className="p-4">
        <div className="flex items-center gap-3">
          <div className="relative flex-shrink-0">
            {org?.logo ? (
              <img src={org.logo} alt={orgName} className="w-9 h-9 rounded-md object-cover" data-testid="img-org-logo" />
            ) : (
              <div className="w-9 h-9 rounded-md bg-primary flex items-center justify-center">
                <span className="text-primary-foreground font-bold text-sm">{orgInitials}</span>
              </div>
            )}
            {isAdmin && canBrand && (
              <>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  data-testid="input-logo-upload"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) uploadLogo.mutate(file);
                  }}
                />
                <Button
                  size="icon"
                  variant="default"
                  onClick={() => logoInputRef.current?.click()}
                  disabled={uploadLogo.isPending}
                  data-testid="button-upload-logo"
                  className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full shadow-md p-0"
                >
                  <Camera className="w-2.5 h-2.5" />
                </Button>
              </>
            )}
          </div>
          <div className="flex-1 min-w-0">
            {editingName ? (
              <div className="flex items-center gap-1">
                <Input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="h-6 text-sm px-1"
                  data-testid="input-org-name"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && newName.trim()) updateName.mutate(newName.trim());
                    if (e.key === "Escape") setEditingName(false);
                  }}
                />
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-5 w-5"
                  onClick={() => { if (newName.trim()) updateName.mutate(newName.trim()); }}
                  data-testid="button-save-org-name"
                >
                  <Check className="w-3 h-3" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-5 w-5"
                  onClick={() => setEditingName(false)}
                >
                  <X className="w-3 h-3" />
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-1 group">
                <Link href="/feed" data-testid="link-home">
                  <h2 className="font-semibold text-sm leading-snug break-words" data-testid="text-org-name">{orgName}</h2>
                </Link>
                {isAdmin && canBrand && (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-5 w-5 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => { setNewName(orgName); setEditingName(true); }}
                    data-testid="button-edit-org-name"
                  >
                    <Edit className="w-3 h-3" />
                  </Button>
                )}
              </div>
            )}
            <p className="text-xs text-muted-foreground leading-tight">Community Platform</p>
          </div>
        </div>
        {isEnterprise() && allChapters.length > 1 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="w-full mt-3 justify-between" data-testid="button-chapter-switcher">
                <span className="truncate text-xs">{org?.name || "Select Chapter"}</span>
                <ChevronsUpDown className="w-3 h-3 flex-shrink-0 ml-1 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              <DropdownMenuLabel className="text-xs">Switch Chapter</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {allChapters.map((chapter) => (
                <DropdownMenuItem
                  key={chapter.id}
                  data-testid={`menu-chapter-${chapter.id}`}
                  className={chapter.id === activeOrgId ? "bg-accent" : ""}
                  onClick={() => {
                    if (chapter.id !== activeOrgId) {
                      switchChapter.mutate(chapter.id);
                    }
                  }}
                >
                  <Building2 className="w-3.5 h-3.5 mr-2 flex-shrink-0" />
                  <span className="truncate text-sm">{chapter.name}</span>
                  {chapter.isPrimary && (
                    <Badge variant="secondary" className="ml-auto text-[10px]">Primary</Badge>
                  )}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </SidebarHeader>
      <SidebarSeparator />
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    data-active={location === item.url || location.startsWith(item.url + "/")}
                    data-testid={`link-${item.title.toLowerCase()}`}
                  >
                    <Link href={item.url}>
                      <item.icon className="w-4 h-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-3 space-y-2">
        <SidebarSeparator />
        <div className="flex items-center justify-between gap-2 px-1">
          <Button
            size="icon"
            variant="ghost"
            onClick={toggleTheme}
            data-testid="button-theme-toggle"
          >
            {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </Button>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => logout.mutate()}
            data-testid="button-logout"
          >
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
        {user && (
          <Link href="/profile">
            <div className="flex items-center gap-3 p-2 rounded-md hover-elevate cursor-pointer">
              <Avatar className="h-8 w-8">
                {user.avatar && <AvatarImage src={user.avatar} alt={`${user.firstName} ${user.lastName}`} />}
                <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate" data-testid="text-user-name">
                  {user.firstName} {user.lastName}
                </p>
                <p className="text-xs text-muted-foreground truncate">{user.title || user.role}</p>
              </div>
            </div>
          </Link>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
