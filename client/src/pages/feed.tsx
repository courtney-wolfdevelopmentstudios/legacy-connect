import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Heart, MessageCircle, Send, Image as ImageIcon, Smile, X, Trash2, AlertTriangle, Clock, CheckCircle2, XCircle, Link as LinkIcon } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useTierAccess } from "@/hooks/use-tier";
import { apiRequest, apiUpload, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Post, User } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";
import data from "@emoji-mart/data";
import Picker from "@emoji-mart/react";

const topics = [
  { value: "main", label: "All Posts" },
  { value: "announcements", label: "Announcements" },
  { value: "help-needed", label: "Help Needed" },
  { value: "shout-out", label: "Shout Outs" },
];

function PostCard({ post, members }: { post: Post; members: User[] }) {
  const { user } = useAuth();
  const author = members.find((m) => m.id === post.authorId);
  const isLiked = post.likes?.includes(user?.id || "");
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState("");

  const { data: comments } = useQuery({
    queryKey: ["/api/posts", post.id, "comments"],
    enabled: showComments,
  });

  const likeMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/posts/${post.id}/like`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organizations"] });
    },
  });

  const commentMutation = useMutation({
    mutationFn: (content: string) => apiRequest("POST", "/api/comments", { postId: post.id, content }),
    onSuccess: () => {
      setCommentText("");
      queryClient.invalidateQueries({ queryKey: ["/api/posts", post.id, "comments"] });
    },
  });

  const initials = author ? `${author.firstName?.[0] || ""}${author.lastName?.[0] || ""}` : "??";
  const officerTitles = ["president", "vice president", "treasurer", "secretary", "chapter president", "vp", "vice-president"];
  const authorTitle = author?.title && author?.status === "alumni" && officerTitles.includes(author.title.toLowerCase().trim()) && !author.title.toLowerCase().startsWith("past ")
    ? `Past ${author.title}`
    : author?.title;

  return (
    <Card data-testid={`card-post-${post.id}`}>
      <CardHeader className="pb-3">
        <div className="flex items-center gap-3">
          <Avatar className="h-10 w-10">
            {author?.avatar && <AvatarImage src={author.avatar} alt={`${author.firstName} ${author.lastName}`} />}
            <AvatarFallback className="bg-primary/10 text-primary text-sm font-semibold">{initials}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-semibold text-sm" data-testid={`text-post-author-${post.id}`}>
                {author ? `${author.firstName} ${author.lastName}` : "Unknown User"}
              </p>
              {authorTitle && (
                <Badge variant="secondary" className="text-xs">{authorTitle}</Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {formatDistanceToNow(new Date(post.createdAt), { addSuffix: true })}
            </p>
          </div>
          <Badge variant="outline" className="text-xs capitalize">{post.topic}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm leading-relaxed whitespace-pre-wrap" data-testid={`text-post-content-${post.id}`}>
          {post.content}
        </p>
        {post.images && post.images.length > 0 && (
          <div className={`grid gap-2 ${post.images.length === 1 ? "grid-cols-1" : "grid-cols-2"}`} data-testid={`post-images-${post.id}`}>
            {post.images.map((img, idx) => (
              <img
                key={idx}
                src={img}
                alt={`Post image ${idx + 1}`}
                className="rounded-md w-full object-cover max-h-80 cursor-pointer"
                onClick={() => window.open(img, "_blank")}
                data-testid={`img-post-${post.id}-${idx}`}
              />
            ))}
          </div>
        )}
        <div className="flex items-center gap-4 pt-2 border-t">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => likeMutation.mutate()}
            className={isLiked ? "text-destructive" : ""}
            data-testid={`button-like-${post.id}`}
          >
            <Heart className={`w-4 h-4 mr-1 ${isLiked ? "fill-current" : ""}`} />
            {post.likes?.length || 0}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowComments(!showComments)}
            data-testid={`button-comments-${post.id}`}
          >
            <MessageCircle className="w-4 h-4 mr-1" />
            Comments
          </Button>
        </div>
        {showComments && (
          <div className="space-y-3 pt-2">
            {(comments as any[])?.map((c: any) => {
              const cAuthor = members.find((m) => m.id === c.authorId);
              return (
                <div key={c.id} className="flex gap-2 pl-2">
                  <Avatar className="h-7 w-7">
                    {cAuthor?.avatar && <AvatarImage src={cAuthor.avatar} alt={`${cAuthor.firstName} ${cAuthor.lastName}`} />}
                    <AvatarFallback className="bg-muted text-xs">
                      {cAuthor ? `${cAuthor.firstName?.[0]}${cAuthor.lastName?.[0]}` : "?"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 bg-muted rounded-md p-2">
                    <p className="text-xs font-medium">
                      {cAuthor ? `${cAuthor.firstName} ${cAuthor.lastName}` : "Unknown"}
                    </p>
                    <p className="text-xs text-muted-foreground">{c.content}</p>
                  </div>
                </div>
              );
            })}
            <div className="flex gap-2 pl-2">
              <Textarea
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Write a comment..."
                className="text-sm min-h-[60px]"
                data-testid={`input-comment-${post.id}`}
              />
              <Button
                size="icon"
                variant="ghost"
                disabled={!commentText.trim() || commentMutation.isPending}
                onClick={() => commentMutation.mutate(commentText)}
                data-testid={`button-send-comment-${post.id}`}
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function JoinOrganizationView() {
  const searchString = window.location.search;
  const urlInviteCode = new URLSearchParams(searchString).get("invite") || "";
  const [inviteCode, setInviteCode] = useState(urlInviteCode);
  const [autoSubmitted, setAutoSubmitted] = useState(false);
  const { toast } = useToast();

  const { data: pendingRequests, isLoading: loadingRequests } = useQuery<any[]>({
    queryKey: ["/api/my-join-requests"],
  });

  const joinMutation = useMutation({
    mutationFn: async (code: string) => {
      const res = await apiRequest("POST", "/api/organizations/join", { inviteCode: code });
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: "Request Submitted", description: `Your request to join ${data.orgName} has been sent. An admin will review it shortly.` });
      setInviteCode("");
      queryClient.invalidateQueries({ queryKey: ["/api/my-join-requests"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  useEffect(() => {
    if (urlInviteCode && !autoSubmitted) {
      setAutoSubmitted(true);
      joinMutation.mutate(urlInviteCode);
    }
  }, [urlInviteCode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = inviteCode.trim();
    if (!code) return;
    let extracted = code;
    try {
      const url = new URL(code);
      const param = url.searchParams.get("invite");
      if (param) extracted = param;
    } catch {
      const match = code.match(/[?&]invite=([a-f0-9]+)/i) || code.match(/invite\/([a-f0-9]+)/i);
      if (match) extracted = match[1];
    }
    joinMutation.mutate(extracted);
  };

  const pendingCount = (pendingRequests || []).filter((r: any) => r.status === "pending").length;

  return (
    <div className="max-w-lg mx-auto p-6 space-y-6">
      <div className="text-center space-y-2">
        <LinkIcon className="w-12 h-12 mx-auto text-muted-foreground" />
        <h2 className="text-2xl font-bold" data-testid="text-join-title">Join an Organization</h2>
        <p className="text-muted-foreground">
          Enter an invite code or paste an invite link to request to join an organization.
        </p>
      </div>

      <Card>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="flex gap-2">
            <Input
              placeholder="Paste invite link or code..."
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              data-testid="input-invite-code"
            />
            <Button type="submit" disabled={!inviteCode.trim() || joinMutation.isPending} data-testid="button-join-org">
              {joinMutation.isPending ? "Submitting..." : "Join"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {loadingRequests ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : (pendingRequests || []).length > 0 ? (
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-muted-foreground">Your Requests</h3>
          {(pendingRequests || []).map((req: any) => (
            <Card key={req.id}>
              <CardContent className="py-3 px-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {req.organizationLogo ? (
                    <Avatar className="w-8 h-8">
                      <AvatarImage src={req.organizationLogo} />
                      <AvatarFallback>{req.organizationName?.[0]}</AvatarFallback>
                    </Avatar>
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm font-medium">
                      {req.organizationName?.[0]}
                    </div>
                  )}
                  <span className="font-medium" data-testid={`text-request-org-${req.id}`}>{req.organizationName}</span>
                </div>
                {req.status === "pending" && (
                  <Badge variant="outline" className="gap-1" data-testid={`badge-request-pending-${req.id}`}>
                    <Clock className="w-3 h-3" /> Pending
                  </Badge>
                )}
                {req.status === "approved" && (
                  <Badge variant="default" className="gap-1 bg-green-600" data-testid={`badge-request-approved-${req.id}`}>
                    <CheckCircle2 className="w-3 h-3" /> Approved
                  </Badge>
                )}
                {req.status === "rejected" && (
                  <Badge variant="destructive" className="gap-1" data-testid={`badge-request-rejected-${req.id}`}>
                    <XCircle className="w-3 h-3" /> Rejected
                  </Badge>
                )}
              </CardContent>
            </Card>
          ))}
          {pendingCount > 0 && (
            <p className="text-sm text-muted-foreground text-center">
              Your request{pendingCount > 1 ? "s are" : " is"} awaiting admin approval.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}

export default function FeedPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { activeOrgId } = useTierAccess();
  const [newPost, setNewPost] = useState("");
  const [selectedTopic, setSelectedTopic] = useState("main");
  const [filterTopic, setFilterTopic] = useState("main");
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showBulkDeleteDialog, setShowBulkDeleteDialog] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const orgId = activeOrgId;
  const isAdmin = user?.role === "admin" || user?.role === "super_admin";

  const { data: postsData, isLoading: postsLoading } = useQuery<Post[]>({
    queryKey: ["/api/organizations", orgId, "posts"],
    enabled: !!orgId,
  });

  const { data: members = [] } = useQuery<User[]>({
    queryKey: ["/api/organizations", orgId, "members"],
    enabled: !!orgId,
  });

  const createPost = useMutation({
    mutationFn: async (data: { content: string; topic: string; organizationId: string; images?: string[] }) => {
      let uploadedImages: string[] | undefined;
      if (imageFiles.length > 0) {
        const formData = new FormData();
        imageFiles.forEach(f => formData.append("images", f));
        const response = await apiUpload("/api/posts/images", formData);
        const result = await response.json();
        uploadedImages = result.urls;
      }
      return apiRequest("POST", "/api/posts", { ...data, images: uploadedImages });
    },
    onSuccess: () => {
      setNewPost("");
      imagePreviews.forEach(url => URL.revokeObjectURL(url));
      setImageFiles([]);
      setImagePreviews([]);
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", orgId, "posts"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create post. Please try again.", variant: "destructive" });
    },
  });

  const bulkDeletePosts = useMutation({
    mutationFn: () => apiRequest("DELETE", `/api/organizations/${orgId}/posts`),
    onSuccess: () => {
      setShowBulkDeleteDialog(false);
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", orgId, "posts"] });
      toast({ title: "All posts deleted", description: "The feed has been cleared." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete posts.", variant: "destructive" });
    },
  });

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length + imageFiles.length > 4) {
      toast({ title: "Too many images", description: "You can attach up to 4 images per post.", variant: "destructive" });
      return;
    }
    const newFiles = [...imageFiles, ...files].slice(0, 4);
    setImageFiles(newFiles);
    const previews = newFiles.map(f => URL.createObjectURL(f));
    setImagePreviews(previews);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeImage = (index: number) => {
    URL.revokeObjectURL(imagePreviews[index]);
    const newFiles = imageFiles.filter((_, i) => i !== index);
    const newPreviews = imagePreviews.filter((_, i) => i !== index);
    setImageFiles(newFiles);
    setImagePreviews(newPreviews);
  };

  const handleEmojiSelect = (emoji: any) => {
    const textarea = textareaRef.current;
    if (textarea) {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const text = newPost;
      const newText = text.substring(0, start) + emoji.native + text.substring(end);
      setNewPost(newText);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + emoji.native.length, start + emoji.native.length);
      }, 0);
    } else {
      setNewPost(prev => prev + emoji.native);
    }
    setShowEmojiPicker(false);
  };

  const filteredPosts = (postsData || []).filter(
    (p) => filterTopic === "main" || p.topic === filterTopic
  );

  if (!orgId) {
    return <JoinOrganizationView />;
  }

  return (
    <div className="max-w-2xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-feed-title">Threads</h1>
          <p className="text-muted-foreground text-sm">Stay connected with your community</p>
        </div>
        {isAdmin && (postsData || []).length > 0 && (
          <Button
            variant="destructive"
            size="sm"
            onClick={() => setShowBulkDeleteDialog(true)}
            data-testid="button-bulk-delete-posts"
          >
            <Trash2 className="w-4 h-4 mr-1" />
            Clear All Posts
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex gap-3">
            <Avatar className="h-10 w-10">
              {user?.avatar && <AvatarImage src={user.avatar} alt={`${user.firstName} ${user.lastName}`} />}
              <AvatarFallback className="bg-primary/10 text-primary text-sm font-semibold">
                {user ? `${user.firstName?.[0]}${user.lastName?.[0]}` : ""}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 space-y-2">
              <Textarea
                ref={textareaRef}
                value={newPost}
                onChange={(e) => setNewPost(e.target.value)}
                placeholder="Share an update with your community..."
                className="min-h-[80px] resize-none"
                data-testid="input-new-post"
              />
              {imagePreviews.length > 0 && (
                <div className="flex gap-2 flex-wrap">
                  {imagePreviews.map((preview, idx) => (
                    <div key={idx} className="relative group">
                      <img src={preview} alt={`Preview ${idx + 1}`} className="h-20 w-20 object-cover rounded-md" />
                      <Button
                        size="icon"
                        variant="destructive"
                        className="absolute -top-2 -right-2 h-5 w-5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={() => removeImage(idx)}
                        data-testid={`button-remove-image-${idx}`}
                      >
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <div className="flex gap-2 flex-wrap">
                    {topics.slice(1).map((t) => (
                      <Badge
                        key={t.value}
                        variant={selectedTopic === t.value ? "default" : "outline"}
                        className="cursor-pointer text-xs"
                        onClick={() => setSelectedTopic(t.value)}
                        data-testid={`badge-topic-${t.value}`}
                      >
                        {t.label}
                      </Badge>
                    ))}
                  </div>
                  <div className="flex items-center gap-1 ml-2 border-l pl-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      multiple
                      className="hidden"
                      onChange={handleImageSelect}
                      data-testid="input-post-image"
                    />
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={imageFiles.length >= 4}
                      data-testid="button-attach-image"
                    >
                      <ImageIcon className="w-4 h-4" />
                    </Button>
                    <div className="relative">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8"
                        onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                        data-testid="button-emoji-picker"
                      >
                        <Smile className="w-4 h-4" />
                      </Button>
                      {showEmojiPicker && (
                        <div className="absolute bottom-10 left-0 z-50">
                          <Picker data={data} onEmojiSelect={handleEmojiSelect} theme="light" previewPosition="none" skinTonePosition="none" />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                <Button
                  size="sm"
                  disabled={(!newPost.trim() && imageFiles.length === 0) || createPost.isPending}
                  onClick={() =>
                    createPost.mutate({
                      content: newPost,
                      topic: selectedTopic,
                      organizationId: orgId,
                    })
                  }
                  data-testid="button-create-post"
                >
                  {createPost.isPending ? "Posting..." : "Post"}
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs value={filterTopic} onValueChange={setFilterTopic}>
        <TabsList className="w-full">
          {topics.map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="flex-1 text-xs" data-testid={`tab-${t.value}`}>
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {postsLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="p-6 space-y-3">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <div className="space-y-1">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
                <Skeleton className="h-16 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredPosts.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-muted-foreground" data-testid="text-no-posts">No posts yet. Be the first to share!</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredPosts.map((post) => (
            <PostCard key={post.id} post={post} members={members as User[]} />
          ))}
        </div>
      )}

      <Dialog open={showBulkDeleteDialog} onOpenChange={setShowBulkDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-destructive" />
              Delete All Posts
            </DialogTitle>
            <DialogDescription>
              This will permanently delete all posts and their comments from your chapter. This action cannot be undone. This is typically done at the end of the year to give the new chapter a clean slate.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowBulkDeleteDialog(false)} data-testid="button-cancel-bulk-delete-posts">
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => bulkDeletePosts.mutate()}
              disabled={bulkDeletePosts.isPending}
              data-testid="button-confirm-bulk-delete-posts"
            >
              {bulkDeletePosts.isPending ? "Deleting..." : "Delete All Posts"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
