import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Send, MessageSquare, ArrowLeft } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useTierAccess } from "@/hooks/use-tier";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { User, Message } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";

export default function MessagesPage() {
  const { user } = useAuth();
  const { activeOrgId } = useTierAccess();
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [messageText, setMessageText] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data: conversations, isLoading: convLoading } = useQuery<
    { user: User; lastMessage: Message; unreadCount: number }[]
  >({
    queryKey: ["/api/messages/conversations"],
    refetchInterval: 5000,
  });

  const { data: members = [] } = useQuery<User[]>({
    queryKey: ["/api/organizations", activeOrgId, "members"],
    enabled: !!activeOrgId,
  });

  const { data: chatMessages, isLoading: msgsLoading } = useQuery<Message[]>({
    queryKey: ["/api/messages", selectedUserId],
    enabled: !!selectedUserId,
    refetchInterval: 3000,
  });

  const sendMessage = useMutation({
    mutationFn: (data: { receiverId: string; content: string }) =>
      apiRequest("POST", "/api/messages", data),
    onSuccess: () => {
      setMessageText("");
      queryClient.invalidateQueries({ queryKey: ["/api/messages", selectedUserId] });
      queryClient.invalidateQueries({ queryKey: ["/api/messages/conversations"] });
    },
  });

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [chatMessages]);

  const selectedUser = selectedUserId
    ? (conversations?.find((c) => c.user.id === selectedUserId)?.user ||
       (members as User[]).find((m) => m.id === selectedUserId))
    : null;

  const otherMembers = (members as User[]).filter(
    (m) => m.id !== user?.id && !conversations?.some((c) => c.user.id === m.id)
  );

  return (
    <div className="h-[calc(100vh-57px)] flex">
      <div className={`w-full sm:w-80 border-r flex flex-col ${selectedUserId ? "hidden sm:flex" : "flex"}`}>
        <div className="p-4 border-b">
          <h1 className="text-lg font-bold" data-testid="text-messages-title">Messages</h1>
        </div>
        <ScrollArea className="flex-1">
          {convLoading ? (
            <div className="p-3 space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-3 p-3">
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <div className="space-y-1 flex-1">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-3 w-40" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-2">
              {conversations?.map((conv) => {
                const initials = `${conv.user.firstName?.[0] || ""}${conv.user.lastName?.[0] || ""}`;
                return (
                  <button
                    key={conv.user.id}
                    onClick={() => setSelectedUserId(conv.user.id)}
                    className={`w-full flex items-center gap-3 p-3 rounded-md text-left hover-elevate ${
                      selectedUserId === conv.user.id ? "bg-accent" : ""
                    }`}
                    data-testid={`button-conversation-${conv.user.id}`}
                  >
                    <Avatar className="h-10 w-10">
                      {conv.user.avatar && <AvatarImage src={conv.user.avatar} alt={`${conv.user.firstName} ${conv.user.lastName}`} />}
                      <AvatarFallback className="bg-primary/10 text-primary text-sm font-semibold">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <p className="font-medium text-sm truncate">{conv.user.firstName} {conv.user.lastName}</p>
                        {conv.unreadCount > 0 && (
                          <Badge className="text-[10px] px-1.5 min-w-[20px] h-5 justify-center">
                            {conv.unreadCount}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground truncate">
                        {conv.lastMessage.content}
                      </p>
                    </div>
                  </button>
                );
              })}
              {otherMembers.length > 0 && (
                <div className="mt-4 px-3">
                  <p className="text-xs text-muted-foreground mb-2 font-medium">Start a conversation</p>
                  {otherMembers.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => setSelectedUserId(m.id)}
                      className="w-full flex items-center gap-3 p-2 rounded-md text-left hover-elevate"
                      data-testid={`button-new-chat-${m.id}`}
                    >
                      <Avatar className="h-8 w-8">
                        {m.avatar && <AvatarImage src={m.avatar} alt={`${m.firstName} ${m.lastName}`} />}
                        <AvatarFallback className="bg-muted text-xs">
                          {m.firstName?.[0]}{m.lastName?.[0]}
                        </AvatarFallback>
                      </Avatar>
                      <p className="text-sm truncate">{m.firstName} {m.lastName}</p>
                    </button>
                  ))}
                </div>
              )}
              {(!conversations || conversations.length === 0) && otherMembers.length === 0 && (
                <div className="p-8 text-center">
                  <MessageSquare className="w-10 h-10 mx-auto text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground" data-testid="text-no-conversations">No conversations yet</p>
                </div>
              )}
            </div>
          )}
        </ScrollArea>
      </div>

      <div className={`flex-1 flex flex-col ${selectedUserId ? "flex" : "hidden sm:flex"}`}>
        {selectedUser ? (
          <>
            <div className="p-4 border-b flex items-center gap-3">
              <Button
                size="icon"
                variant="ghost"
                className="sm:hidden"
                onClick={() => setSelectedUserId(null)}
                data-testid="button-back"
              >
                <ArrowLeft className="w-4 h-4" />
              </Button>
              <Avatar className="h-8 w-8">
                {selectedUser.avatar && <AvatarImage src={selectedUser.avatar} alt={`${selectedUser.firstName} ${selectedUser.lastName}`} />}
                <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                  {selectedUser.firstName?.[0]}{selectedUser.lastName?.[0]}
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="font-semibold text-sm" data-testid="text-chat-name">
                  {selectedUser.firstName} {selectedUser.lastName}
                </p>
                {selectedUser.title && (
                  <p className="text-xs text-muted-foreground">{selectedUser.title}</p>
                )}
              </div>
            </div>
            <ScrollArea className="flex-1 p-4" ref={scrollRef}>
              <div className="space-y-3 max-w-xl mx-auto">
                {msgsLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-10 w-48" />
                    ))}
                  </div>
                ) : (chatMessages || []).length === 0 ? (
                  <div className="text-center py-10">
                    <p className="text-sm text-muted-foreground">Start the conversation</p>
                  </div>
                ) : (
                  (chatMessages || []).map((msg) => {
                    const isMine = msg.senderId === user?.id;
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${isMine ? "justify-end" : "justify-start"}`}
                        data-testid={`message-${msg.id}`}
                      >
                        <div
                          className={`max-w-[75%] rounded-md px-3 py-2 ${
                            isMine
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted"
                          }`}
                        >
                          <p className="text-sm">{msg.content}</p>
                          <p className={`text-[10px] mt-1 ${isMine ? "text-primary-foreground/60" : "text-muted-foreground"}`}>
                            {formatDistanceToNow(new Date(msg.createdAt), { addSuffix: true })}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </ScrollArea>
            <div className="p-4 border-t">
              <div className="flex gap-2 max-w-xl mx-auto">
                <Input
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  placeholder="Type a message..."
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && messageText.trim()) {
                      e.preventDefault();
                      sendMessage.mutate({ receiverId: selectedUserId!, content: messageText });
                    }
                  }}
                  data-testid="input-message"
                />
                <Button
                  size="icon"
                  disabled={!messageText.trim() || sendMessage.isPending}
                  onClick={() => sendMessage.mutate({ receiverId: selectedUserId!, content: messageText })}
                  data-testid="button-send-message"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <MessageSquare className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
              <p className="text-muted-foreground" data-testid="text-select-conversation">Select a conversation to start messaging</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
