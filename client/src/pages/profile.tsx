import { useState, useRef, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import {
  MapPin, GraduationCap, Briefcase, Mail, Linkedin, Github,
  Twitter, Instagram, Edit, UserCheck, Calendar, Building, ArrowLeft, Camera, Award, Plus, Trash2, FileText, Upload, Download, X, ZoomIn
} from "lucide-react";
import { Dialog as UpgradeDialog, DialogContent as UpgradeDialogContent, DialogHeader as UpgradeDialogHeader, DialogTitle as UpgradeDialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, apiUpload, queryClient } from "@/lib/queryClient";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "wouter";
import Cropper from "react-easy-crop";
import type { User } from "@shared/schema";

async function getCroppedImg(imageSrc: string, pixelCrop: { x: number; y: number; width: number; height: number }): Promise<Blob> {
  const image = new Image();
  image.crossOrigin = "anonymous";
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = reject;
    image.src = imageSrc;
  });
  const canvas = document.createElement("canvas");
  const size = 400;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    size,
    size
  );
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob!), "image/jpeg", 0.9);
  });
}

const editSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  bio: z.string().optional(),
  title: z.string().optional(),
  major: z.string().optional(),
  graduationYear: z.coerce.number().min(1900).max(2100).optional().or(z.literal("")),
  pronouns: z.string().optional(),
  location: z.string().optional(),
  isMentorAvailable: z.boolean(),
  socials: z.object({
    linkedin: z.string().optional(),
    github: z.string().optional(),
    twitter: z.string().optional(),
    instagram: z.string().optional(),
  }).optional(),
});

const experienceSchema = z.object({
  title: z.string().min(1, "Job title is required"),
  company: z.string().min(1, "Company is required"),
  startDate: z.string().min(1, "Start date is required"),
  endDate: z.string().optional(),
  description: z.string().optional(),
  current: z.boolean(),
});

type ExperienceEntry = z.infer<typeof experienceSchema>;

function SocialLink({ icon: Icon, href, label }: { icon: any; href?: string; label: string }) {
  if (!href) return null;
  return (
    <a
      href={href.startsWith("http") ? href : `https://${href}`}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-2 text-sm text-muted-foreground hover-elevate p-2 rounded-md"
      data-testid={`link-social-${label.toLowerCase()}`}
    >
      <Icon className="w-4 h-4" />
      <span>{label}</span>
    </a>
  );
}

export default function ProfilePage() {
  const params = useParams<{ id?: string }>();
  const { user: currentUser } = useAuth();
  const profileId = params.id || currentUser?.id;
  const isOwnProfile = !params.id || params.id === currentUser?.id;
  const [editOpen, setEditOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [expDialogOpen, setExpDialogOpen] = useState(false);
  const [editingExpIndex, setEditingExpIndex] = useState<number | null>(null);
  const { toast } = useToast();

  const { data: profileUser, isLoading } = useQuery<User>({
    queryKey: ["/api/users", profileId],
    enabled: !!profileId,
  });

  const form = useForm({
    resolver: zodResolver(editSchema),
    defaultValues: {
      firstName: profileUser?.firstName || "",
      lastName: profileUser?.lastName || "",
      bio: profileUser?.bio || "",
      title: profileUser?.title || "",
      major: profileUser?.major || "",
      graduationYear: profileUser?.graduationYear || undefined,
      pronouns: profileUser?.pronouns || "",
      location: profileUser?.location || "",
      isMentorAvailable: profileUser?.isMentorAvailable || false,
      socials: {
        linkedin: (profileUser?.socials as any)?.linkedin || "",
        github: (profileUser?.socials as any)?.github || "",
        twitter: (profileUser?.socials as any)?.twitter || "",
        instagram: (profileUser?.socials as any)?.instagram || "",
      },
    },
  });

  const updateProfile = useMutation({
    mutationFn: (data: any) => {
      const payload = { ...data };
      if (payload.graduationYear === "" || payload.graduationYear === undefined) {
        payload.graduationYear = null;
      }
      if (payload.socials) {
        const cleaned: any = {};
        for (const [k, v] of Object.entries(payload.socials)) {
          if (v && typeof v === "string" && v.trim()) cleaned[k] = v.trim();
        }
        payload.socials = Object.keys(cleaned).length > 0 ? cleaned : null;
      }
      return apiRequest("PATCH", `/api/users/${profileId}`, payload);
    },
    onSuccess: () => {
      setEditOpen(false);
      queryClient.invalidateQueries({ queryKey: ["/api/users", profileId] });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      if (currentUser?.organizationId) {
        queryClient.invalidateQueries({ queryKey: ["/api/organizations", currentUser.organizationId, "members"] });
      }
    },
  });

  const toggleMentor = useMutation({
    mutationFn: () =>
      apiRequest("PATCH", `/api/users/${profileId}`, {
        isMentorAvailable: !profileUser?.isMentorAvailable,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users", profileId] });
      if (currentUser?.organizationId) {
        queryClient.invalidateQueries({ queryKey: ["/api/organizations", currentUser.organizationId, "members"] });
      }
    },
  });

  const upgradeToAlumni = useMutation({
    mutationFn: () => apiRequest("POST", `/api/users/${profileId}/upgrade-alumni`),
    onSuccess: () => {
      setUpgradeOpen(false);
      queryClient.invalidateQueries({ queryKey: ["/api/users", profileId] });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      toast({ title: "Welcome, Alumni!", description: "Your status has been upgraded to Alumni Professional." });
    },
    onError: (error: Error) => {
      toast({ title: "Upgrade failed", description: error.message, variant: "destructive" });
    },
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [cropDialogOpen, setCropDialogOpen] = useState(false);
  const [cropImage, setCropImage] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<{ x: number; y: number; width: number; height: number } | null>(null);

  const onCropComplete = useCallback((_: any, croppedPixels: { x: number; y: number; width: number; height: number }) => {
    setCroppedAreaPixels(croppedPixels);
  }, []);

  const handleFileSelect = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setCropImage(reader.result as string);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setCropDialogOpen(true);
    };
    reader.readAsDataURL(file);
  };

  const uploadAvatar = useMutation({
    mutationFn: async (blob: Blob) => {
      const formData = new FormData();
      formData.append("avatar", blob, "avatar.jpg");
      const res = await apiUpload("/api/users/avatar", formData);
      return res.json();
    },
    onSuccess: () => {
      if (fileInputRef.current) fileInputRef.current.value = "";
      setCropDialogOpen(false);
      setCropImage(null);
      queryClient.invalidateQueries({ queryKey: ["/api/users", profileId] });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      if (currentUser?.organizationId) {
        queryClient.invalidateQueries({ queryKey: ["/api/organizations", currentUser.organizationId, "members"] });
      }
    },
    onError: () => {
      if (fileInputRef.current) fileInputRef.current.value = "";
    },
  });

  const handleCropSave = async () => {
    if (!cropImage || !croppedAreaPixels) return;
    const croppedBlob = await getCroppedImg(cropImage, croppedAreaPixels);
    uploadAvatar.mutate(croppedBlob);
  };

  const resumeInputRef = useRef<HTMLInputElement>(null);
  const uploadResume = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("resume", file);
      const res = await apiUpload("/api/users/resume", formData);
      return res.json();
    },
    onSuccess: () => {
      if (resumeInputRef.current) resumeInputRef.current.value = "";
      queryClient.invalidateQueries({ queryKey: ["/api/users", profileId] });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      toast({ title: "Resume uploaded", description: "Your resume has been saved." });
    },
    onError: (error: Error) => {
      if (resumeInputRef.current) resumeInputRef.current.value = "";
      toast({ title: "Upload failed", description: error.message, variant: "destructive" });
    },
  });

  const deleteResume = useMutation({
    mutationFn: () => apiRequest("DELETE", "/api/users/resume"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users", profileId] });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      toast({ title: "Resume removed" });
    },
  });

  const expForm = useForm({
    resolver: zodResolver(experienceSchema),
    defaultValues: {
      title: "",
      company: "",
      startDate: "",
      endDate: "",
      description: "",
      current: false,
    },
  });

  const currentWatch = expForm.watch("current");

  const saveExperience = useMutation({
    mutationFn: (entry: ExperienceEntry) => {
      const existing = ((profileUser?.experience as any[]) || []).slice();
      if (editingExpIndex !== null) {
        existing[editingExpIndex] = entry;
      } else {
        existing.push(entry);
      }
      return apiRequest("PATCH", `/api/users/${profileId}`, { experience: existing });
    },
    onSuccess: () => {
      setExpDialogOpen(false);
      setEditingExpIndex(null);
      expForm.reset({ title: "", company: "", startDate: "", endDate: "", description: "", current: false });
      queryClient.invalidateQueries({ queryKey: ["/api/users", profileId] });
    },
  });

  const deleteExperience = useMutation({
    mutationFn: (index: number) => {
      const existing = ((profileUser?.experience as any[]) || []).filter((_, i) => i !== index);
      return apiRequest("PATCH", `/api/users/${profileId}`, { experience: existing });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users", profileId] });
    },
  });

  const openAddExperience = () => {
    setEditingExpIndex(null);
    expForm.reset({ title: "", company: "", startDate: "", endDate: "", description: "", current: false });
    setExpDialogOpen(true);
  };

  const openEditExperience = (index: number) => {
    const exp = ((profileUser?.experience as any[]) || [])[index];
    if (!exp) return;
    setEditingExpIndex(index);
    expForm.reset({
      title: exp.title || "",
      company: exp.company || "",
      startDate: exp.startDate || "",
      endDate: exp.endDate || "",
      description: exp.description || "",
      current: exp.current || false,
    });
    setExpDialogOpen(true);
  };

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto p-6 space-y-6">
        <div className="flex items-center gap-6">
          <Skeleton className="h-24 w-24 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-32" />
          </div>
        </div>
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (!profileUser) {
    return (
      <div className="max-w-3xl mx-auto p-6 text-center">
        <p className="text-muted-foreground">User not found</p>
      </div>
    );
  }

  const initials = `${profileUser.firstName?.[0] || ""}${profileUser.lastName?.[0] || ""}`;
  const leadershipTitles = ["president", "vice president", "treasurer", "secretary", "chapter president", "vp", "vice-president", "national president", "vp operations"];
  const displayTitle = profileUser.title && profileUser.status === "alumni" && leadershipTitles.includes(profileUser.title.toLowerCase().trim()) && !profileUser.title.toLowerCase().startsWith("past ")
    ? `Past ${profileUser.title}`
    : profileUser.title;

  const socials = (profileUser.socials as any) || {};
  const experience = (profileUser.experience as any[]) || [];

  return (
    <div className="max-w-3xl mx-auto p-4 sm:p-6 space-y-6">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => window.history.length > 1 ? window.history.back() : window.location.assign("/feed")}
        data-testid="button-back"
        className="gap-1"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </Button>
      {isOwnProfile && profileUser.status === "student" && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-full bg-primary/10">
                <Award className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="font-medium text-sm" data-testid="text-upgrade-prompt">Ready to graduate?</p>
                <p className="text-xs text-muted-foreground">Upgrade to Alumni Professional to access the Giving page and be listed as an alumni member.</p>
              </div>
            </div>
            <Button size="sm" onClick={() => setUpgradeOpen(true)} data-testid="button-upgrade-alumni">
              Upgrade to Alumni
            </Button>
          </CardContent>
        </Card>
      )}

      <UpgradeDialog open={upgradeOpen} onOpenChange={setUpgradeOpen}>
        <UpgradeDialogContent>
          <UpgradeDialogHeader>
            <UpgradeDialogTitle className="flex items-center gap-2">
              <Award className="w-5 h-5 text-primary" />
              Upgrade to Alumni Professional
            </UpgradeDialogTitle>
          </UpgradeDialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Congratulations on graduating! Upgrading your status to Alumni Professional will:
            </p>
            <ul className="text-sm space-y-2 ml-4">
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0" />
                Move you to the Alumni Professionals section in the member directory
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0" />
                Give you access to the Giving page to support your chapter
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0" />
                Update any officer titles to reflect your alumni status
              </li>
            </ul>
            <p className="text-xs text-muted-foreground">This change cannot be undone.</p>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setUpgradeOpen(false)} data-testid="button-cancel-upgrade">
                Not Yet
              </Button>
              <Button
                onClick={() => upgradeToAlumni.mutate()}
                disabled={upgradeToAlumni.isPending}
                data-testid="button-confirm-upgrade"
              >
                {upgradeToAlumni.isPending ? "Upgrading..." : "Confirm Upgrade"}
              </Button>
            </div>
          </div>
        </UpgradeDialogContent>
      </UpgradeDialog>

      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row items-start gap-6">
            <div className="relative flex-shrink-0">
              <Avatar className="h-24 w-24">
                {profileUser.avatar && (
                  <AvatarImage src={profileUser.avatar} alt={`${profileUser.firstName} ${profileUser.lastName}`} />
                )}
                <AvatarFallback className="bg-primary/10 text-primary text-2xl font-bold">
                  {initials}
                </AvatarFallback>
              </Avatar>
              {isOwnProfile && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    data-testid="input-avatar-upload"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFileSelect(file);
                    }}
                  />
                  <Button
                    size="icon"
                    variant="default"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadAvatar.isPending}
                    data-testid="button-upload-avatar"
                    className="absolute bottom-0 right-0 h-7 w-7 rounded-full shadow-md"
                  >
                    <Camera className="w-3.5 h-3.5" />
                  </Button>
                </>
              )}

              <Dialog open={cropDialogOpen} onOpenChange={(open) => { if (!open) { setCropDialogOpen(false); setCropImage(null); } }}>
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle>Crop Profile Photo</DialogTitle>
                  </DialogHeader>
                  {cropImage && (
                    <div className="space-y-4">
                      <div className="relative w-full h-72 bg-muted rounded-md overflow-hidden">
                        <Cropper
                          image={cropImage}
                          crop={crop}
                          zoom={zoom}
                          aspect={1}
                          cropShape="round"
                          showGrid={false}
                          onCropChange={setCrop}
                          onZoomChange={setZoom}
                          onCropComplete={onCropComplete}
                        />
                      </div>
                      <div className="flex items-center gap-3 px-1">
                        <ZoomIn className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                        <Slider
                          min={1}
                          max={3}
                          step={0.1}
                          value={[zoom]}
                          onValueChange={([val]) => setZoom(val)}
                          data-testid="slider-zoom"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" onClick={() => { setCropDialogOpen(false); setCropImage(null); }} data-testid="button-crop-cancel">
                          Cancel
                        </Button>
                        <Button onClick={handleCropSave} disabled={uploadAvatar.isPending} data-testid="button-crop-save">
                          {uploadAvatar.isPending ? "Saving..." : "Save"}
                        </Button>
                      </div>
                    </div>
                  )}
                </DialogContent>
              </Dialog>
            </div>
            <div className="flex-1 min-w-0 space-y-3">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <h1 className="text-2xl font-bold" data-testid="text-profile-name">
                    {profileUser.firstName} {profileUser.lastName}
                  </h1>
                  {profileUser.pronouns && (
                    <p className="text-sm text-muted-foreground">{profileUser.pronouns}</p>
                  )}
                  {displayTitle && (
                    <p className="text-sm font-medium mt-1" data-testid="text-profile-title">{displayTitle}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant={profileUser.status === "alumni" ? "default" : "outline"} className="capitalize">
                    {profileUser.status}
                  </Badge>
                  {profileUser.isMentorAvailable && (
                    <Badge>
                      <UserCheck className="w-3 h-3 mr-1" />Mentor
                    </Badge>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
                {profileUser.location && (
                  <span className="flex items-center gap-1"><MapPin className="w-4 h-4" />{profileUser.location}</span>
                )}
                {profileUser.major && (
                  <span className="flex items-center gap-1"><GraduationCap className="w-4 h-4" />{profileUser.major}</span>
                )}
                {profileUser.graduationYear && (
                  <span className="flex items-center gap-1"><Calendar className="w-4 h-4" />Class of {profileUser.graduationYear}</span>
                )}
              </div>

              {profileUser.bio && (
                <p className="text-sm leading-relaxed" data-testid="text-profile-bio">{profileUser.bio}</p>
              )}

              <div className="flex items-center gap-2 flex-wrap">
                {isOwnProfile && (
                  <>
                    <Dialog open={editOpen} onOpenChange={(open) => {
                      setEditOpen(open);
                      if (open && profileUser) {
                        const s = (profileUser.socials as any) || {};
                        form.reset({
                          firstName: profileUser.firstName,
                          lastName: profileUser.lastName,
                          bio: profileUser.bio || "",
                          title: profileUser.title || "",
                          major: profileUser.major || "",
                          graduationYear: profileUser.graduationYear || undefined,
                          pronouns: profileUser.pronouns || "",
                          location: profileUser.location || "",
                          isMentorAvailable: profileUser.isMentorAvailable,
                          socials: {
                            linkedin: s.linkedin || "",
                            github: s.github || "",
                            twitter: s.twitter || "",
                            instagram: s.instagram || "",
                          },
                        });
                      }
                    }}>
                      <DialogTrigger asChild>
                        <Button variant="outline" size="sm" data-testid="button-edit-profile">
                          <Edit className="w-4 h-4 mr-1" />Edit Profile
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
                        <DialogHeader>
                          <DialogTitle>Edit Profile</DialogTitle>
                        </DialogHeader>
                        <Form {...form}>
                          <form onSubmit={form.handleSubmit((data) => updateProfile.mutate(data))} className="space-y-4">
                            <div className="grid grid-cols-2 gap-3">
                              <FormField control={form.control} name="firstName" render={({ field }) => (
                                <FormItem><FormLabel>First Name</FormLabel><FormControl><Input data-testid="input-edit-first-name" {...field} /></FormControl><FormMessage /></FormItem>
                              )} />
                              <FormField control={form.control} name="lastName" render={({ field }) => (
                                <FormItem><FormLabel>Last Name</FormLabel><FormControl><Input data-testid="input-edit-last-name" {...field} /></FormControl><FormMessage /></FormItem>
                              )} />
                            </div>
                            <FormField control={form.control} name="title" render={({ field }) => (
                              <FormItem><FormLabel>Title</FormLabel><FormControl><Input data-testid="input-edit-title" {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                            <FormField control={form.control} name="bio" render={({ field }) => (
                              <FormItem><FormLabel>Bio</FormLabel><FormControl><Textarea data-testid="input-edit-bio" {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                            <FormField control={form.control} name="location" render={({ field }) => (
                              <FormItem><FormLabel>Location</FormLabel><FormControl><Input data-testid="input-edit-location" {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                            <FormField control={form.control} name="major" render={({ field }) => (
                              <FormItem><FormLabel>Major</FormLabel><FormControl><Input data-testid="input-edit-major" {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                            <FormField control={form.control} name="graduationYear" render={({ field }) => (
                              <FormItem><FormLabel>Graduation Year</FormLabel><FormControl><Input type="number" placeholder="e.g. 2024" data-testid="input-edit-graduation-year" {...field} value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))} /></FormControl><FormMessage /></FormItem>
                            )} />
                            <FormField control={form.control} name="pronouns" render={({ field }) => (
                              <FormItem><FormLabel>Pronouns</FormLabel><FormControl><Input data-testid="input-edit-pronouns" {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                            <div className="space-y-3 border-t pt-3">
                              <p className="text-sm font-medium">Social Links</p>
                              <FormField control={form.control} name="socials.linkedin" render={({ field }) => (
                                <FormItem><FormLabel>LinkedIn</FormLabel><FormControl><Input placeholder="https://linkedin.com/in/yourprofile" data-testid="input-edit-linkedin" {...field} /></FormControl><FormMessage /></FormItem>
                              )} />
                              <FormField control={form.control} name="socials.github" render={({ field }) => (
                                <FormItem><FormLabel>GitHub</FormLabel><FormControl><Input placeholder="https://github.com/yourusername" data-testid="input-edit-github" {...field} /></FormControl><FormMessage /></FormItem>
                              )} />
                              <FormField control={form.control} name="socials.twitter" render={({ field }) => (
                                <FormItem><FormLabel>Twitter / X</FormLabel><FormControl><Input placeholder="https://twitter.com/yourhandle" data-testid="input-edit-twitter" {...field} /></FormControl><FormMessage /></FormItem>
                              )} />
                              <FormField control={form.control} name="socials.instagram" render={({ field }) => (
                                <FormItem><FormLabel>Instagram</FormLabel><FormControl><Input placeholder="https://instagram.com/yourhandle" data-testid="input-edit-instagram" {...field} /></FormControl><FormMessage /></FormItem>
                              )} />
                            </div>
                            <FormField control={form.control} name="isMentorAvailable" render={({ field }) => (
                              <FormItem className="flex items-center justify-between">
                                <FormLabel>Available as Mentor</FormLabel>
                                <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} data-testid="switch-edit-mentor" /></FormControl>
                              </FormItem>
                            )} />
                            <Button type="submit" className="w-full" disabled={updateProfile.isPending} data-testid="button-save-profile">
                              {updateProfile.isPending ? "Saving..." : "Save Changes"}
                            </Button>
                          </form>
                        </Form>
                      </DialogContent>
                    </Dialog>
                    <div className="flex items-center gap-2 text-sm">
                      <span className="text-muted-foreground">Mentor:</span>
                      <Switch
                        checked={profileUser.isMentorAvailable}
                        onCheckedChange={() => toggleMentor.mutate()}
                        data-testid="switch-mentor-toggle"
                      />
                    </div>
                  </>
                )}
                {!isOwnProfile && (
                  <Link href={`/messages`}>
                    <Button size="sm" data-testid="button-message-user">
                      <Mail className="w-4 h-4 mr-1" />Message
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {(socials.linkedin || socials.github || socials.twitter || socials.instagram) && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Social Links</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            <SocialLink icon={Linkedin} href={socials.linkedin} label="LinkedIn" />
            <SocialLink icon={Github} href={socials.github} label="GitHub" />
            <SocialLink icon={Twitter} href={socials.twitter} label="Twitter" />
            <SocialLink icon={Instagram} href={socials.instagram} label="Instagram" />
          </CardContent>
        </Card>
      )}

      {profileUser.status === "student" && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="w-4 h-4" />Resume
              </CardTitle>
              {isOwnProfile && (
                <div className="flex items-center gap-2">
                  <input
                    ref={resumeInputRef}
                    type="file"
                    accept="application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) uploadResume.mutate(file);
                    }}
                    data-testid="input-resume-upload"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => resumeInputRef.current?.click()}
                    disabled={uploadResume.isPending}
                    data-testid="button-upload-resume"
                  >
                    <Upload className="w-4 h-4 mr-1" />
                    {uploadResume.isPending ? "Uploading..." : (profileUser.resume ? "Replace" : "Upload")}
                  </Button>
                  {profileUser.resume && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive"
                      onClick={() => deleteResume.mutate()}
                      disabled={deleteResume.isPending}
                      data-testid="button-delete-resume"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {profileUser.resume ? (
              <a
                href={profileUser.resume}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 p-3 rounded-md border hover:bg-muted/50 transition-colors"
                data-testid="link-view-resume"
              >
                <div className="flex-shrink-0 w-10 h-10 rounded bg-primary/10 flex items-center justify-center">
                  <FileText className="w-5 h-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">Resume</p>
                  <p className="text-xs text-muted-foreground">PDF Document — Click to view</p>
                </div>
                <Download className="w-4 h-4 text-muted-foreground" />
              </a>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-2" data-testid="text-no-resume">
                {isOwnProfile ? "Upload your resume to share with the community." : "No resume uploaded yet."}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Briefcase className="w-4 h-4" />Experience
            </CardTitle>
            {isOwnProfile && (
              <Button variant="outline" size="sm" onClick={openAddExperience} data-testid="button-add-experience">
                <Plus className="w-4 h-4 mr-1" />Add
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {experience.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-2" data-testid="text-no-experience">
              {isOwnProfile ? "Add your work experience to build your professional profile." : "No experience added yet."}
            </p>
          ) : (
            experience.map((exp, i) => (
              <div key={i}>
                {i > 0 && <Separator className="mb-4" />}
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm" data-testid={`text-exp-title-${i}`}>{exp.title}</p>
                      <p className="text-sm text-muted-foreground flex items-center gap-1">
                        <Building className="w-3 h-3" />{exp.company}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      {exp.current && <Badge variant="secondary" className="text-xs">Current</Badge>}
                      {isOwnProfile && (
                        <>
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditExperience(i)} data-testid={`button-edit-exp-${i}`}>
                            <Edit className="w-3 h-3" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteExperience.mutate(i)} data-testid={`button-delete-exp-${i}`}>
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {exp.startDate} - {exp.current ? "Present" : exp.endDate}
                  </p>
                  {exp.description && (
                    <p className="text-sm text-muted-foreground mt-1">{exp.description}</p>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Dialog open={expDialogOpen} onOpenChange={(open) => { setExpDialogOpen(open); if (!open) setEditingExpIndex(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingExpIndex !== null ? "Edit Experience" : "Add Experience"}</DialogTitle>
          </DialogHeader>
          <Form {...expForm}>
            <form onSubmit={expForm.handleSubmit((data) => saveExperience.mutate(data as ExperienceEntry))} className="space-y-4">
              <FormField control={expForm.control} name="title" render={({ field }) => (
                <FormItem><FormLabel>Job Title</FormLabel><FormControl><Input placeholder="e.g. Software Engineer" data-testid="input-exp-title" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={expForm.control} name="company" render={({ field }) => (
                <FormItem><FormLabel>Company</FormLabel><FormControl><Input placeholder="e.g. Google" data-testid="input-exp-company" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <div className="grid grid-cols-2 gap-3">
                <FormField control={expForm.control} name="startDate" render={({ field }) => (
                  <FormItem><FormLabel>Start Date</FormLabel><FormControl><Input placeholder="e.g. Jan 2023" data-testid="input-exp-start" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={expForm.control} name="endDate" render={({ field }) => (
                  <FormItem><FormLabel>End Date</FormLabel><FormControl><Input placeholder={currentWatch ? "Present" : "e.g. Dec 2024"} disabled={currentWatch} data-testid="input-exp-end" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
              </div>
              <FormField control={expForm.control} name="current" render={({ field }) => (
                <FormItem className="flex items-center justify-between">
                  <FormLabel>I currently work here</FormLabel>
                  <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} data-testid="switch-exp-current" /></FormControl>
                </FormItem>
              )} />
              <FormField control={expForm.control} name="description" render={({ field }) => (
                <FormItem><FormLabel>Description</FormLabel><FormControl><Textarea placeholder="Describe your role and responsibilities..." data-testid="input-exp-description" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <Button type="submit" className="w-full" disabled={saveExperience.isPending} data-testid="button-save-experience">
                {saveExperience.isPending ? "Saving..." : (editingExpIndex !== null ? "Update Experience" : "Add Experience")}
              </Button>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
