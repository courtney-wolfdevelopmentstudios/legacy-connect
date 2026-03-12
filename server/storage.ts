import { db } from "./db";
import { eq, and, or, desc, asc } from "drizzle-orm";
import {
  users, organizations, posts, comments, events, messages, donations, userOrganizations, joinRequests, supportTickets, emailTemplates, userActivityLogs,
  type User, type InsertUser,
  type Organization, type InsertOrganization,
  type Post, type InsertPost,
  type Comment, type InsertComment,
  type Event, type InsertEvent,
  type Message, type InsertMessage,
  type Donation, type InsertDonation,
  type UserOrganization, type InsertUserOrganization,
  type JoinRequest, type InsertJoinRequest,
  type SupportTicket, type InsertSupportTicket,
  type EmailTemplate,
  type UserActivityLog, type InsertUserActivityLog,
} from "@shared/schema";
import { sql } from "drizzle-orm";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, data: Partial<User>): Promise<User | undefined>;
  getUsersByOrganization(orgId: string): Promise<User[]>;

  getOrganization(id: string): Promise<Organization | undefined>;
  getOrganizationBySlug(slug: string): Promise<Organization | undefined>;
  createOrganization(org: InsertOrganization): Promise<Organization>;
  updateOrganization(id: string, data: Partial<Organization>): Promise<Organization | undefined>;
  getAllOrganizations(): Promise<Organization[]>;

  getPostsByOrganization(orgId: string): Promise<Post[]>;
  createPost(post: InsertPost): Promise<Post>;
  toggleLike(postId: string, userId: string): Promise<Post | undefined>;

  getCommentsByPost(postId: string): Promise<Comment[]>;
  createComment(comment: InsertComment): Promise<Comment>;

  getEventsByOrganization(orgId: string): Promise<Event[]>;
  createEvent(event: InsertEvent): Promise<Event>;
  toggleAttendee(eventId: string, userId: string): Promise<Event | undefined>;

  getMessagesBetweenUsers(userId1: string, userId2: string): Promise<Message[]>;
  getConversations(userId: string): Promise<{ user: User; lastMessage: Message; unreadCount: number }[]>;
  createMessage(message: InsertMessage): Promise<Message>;
  markMessagesAsRead(senderId: string, receiverId: string): Promise<void>;

  getDonationsByOrganization(orgId: string): Promise<Donation[]>;
  createDonation(donation: InsertDonation): Promise<Donation>;
  getDonationsByUser(userId: string): Promise<Donation[]>;

  getAllUsers(): Promise<User[]>;
  getAllPosts(): Promise<Post[]>;
  getAllDonations(): Promise<Donation[]>;
  getAllEvents(): Promise<Event[]>;
  deleteUser(id: string): Promise<void>;
  deleteAllPostsByOrganization(orgId: string): Promise<void>;
  deleteAllEventsByOrganization(orgId: string): Promise<void>;

  setResetToken(email: string, token: string, expiry: Date): Promise<User | undefined>;
  getUserByResetToken(token: string): Promise<User | undefined>;
  clearResetToken(userId: string): Promise<void>;

  getChildOrganizations(parentOrgId: string): Promise<Organization[]>;
  getUserOrganizations(userId: string): Promise<UserOrganization[]>;
  addUserToOrganization(data: InsertUserOrganization): Promise<UserOrganization>;
  removeUserFromOrganization(userId: string, orgId: string): Promise<void>;

  getOrganizationByInviteCode(inviteCode: string): Promise<Organization | undefined>;
  createJoinRequest(data: InsertJoinRequest): Promise<JoinRequest>;
  getJoinRequestsByOrganization(orgId: string): Promise<JoinRequest[]>;
  getJoinRequestsByUser(userId: string): Promise<JoinRequest[]>;
  getJoinRequestByUserAndOrg(userId: string, orgId: string): Promise<JoinRequest | undefined>;
  getJoinRequest(id: string): Promise<JoinRequest | undefined>;
  updateJoinRequest(id: string, data: Partial<JoinRequest>): Promise<JoinRequest | undefined>;

  logActivity(data: InsertUserActivityLog): Promise<UserActivityLog>;
  getActivityLogsSince(since: Date): Promise<UserActivityLog[]>;

  createSupportTicket(data: InsertSupportTicket): Promise<SupportTicket>;
  getSupportTicketsBySubmitter(userId: string): Promise<SupportTicket[]>;
  getSupportTicketsByOrganization(orgId: string): Promise<SupportTicket[]>;
  getAllSupportTickets(): Promise<SupportTicket[]>;
  getSupportTicket(id: string): Promise<SupportTicket | undefined>;
  updateSupportTicket(id: string, data: Partial<SupportTicket>): Promise<SupportTicket | undefined>;

  getAllEmailTemplates(): Promise<EmailTemplate[]>;
  getEmailTemplate(id: string): Promise<EmailTemplate | undefined>;
  getEmailTemplateByType(templateType: string): Promise<EmailTemplate | undefined>;
  updateEmailTemplate(id: string, data: Partial<EmailTemplate>): Promise<EmailTemplate | undefined>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async updateUser(id: string, data: Partial<User>): Promise<User | undefined> {
    const [user] = await db.update(users).set(data).where(eq(users.id, id)).returning();
    return user;
  }

  async getUsersByOrganization(orgId: string): Promise<User[]> {
    return db.select().from(users).where(eq(users.organizationId, orgId));
  }

  async getOrganization(id: string): Promise<Organization | undefined> {
    const [org] = await db.select().from(organizations).where(eq(organizations.id, id));
    return org;
  }

  async getOrganizationBySlug(slug: string): Promise<Organization | undefined> {
    const [org] = await db.select().from(organizations).where(eq(organizations.slug, slug));
    return org;
  }

  async createOrganization(org: InsertOrganization): Promise<Organization> {
    const [result] = await db.insert(organizations).values(org).returning();
    return result;
  }

  async updateOrganization(id: string, data: Partial<Organization>): Promise<Organization | undefined> {
    const [result] = await db.update(organizations).set(data).where(eq(organizations.id, id)).returning();
    return result;
  }

  async getAllOrganizations(): Promise<Organization[]> {
    return db.select().from(organizations);
  }

  async getPostsByOrganization(orgId: string): Promise<Post[]> {
    return db.select().from(posts).where(eq(posts.organizationId, orgId)).orderBy(desc(posts.createdAt));
  }

  async createPost(post: InsertPost): Promise<Post> {
    const [result] = await db.insert(posts).values(post).returning();
    return result;
  }

  async toggleLike(postId: string, userId: string): Promise<Post | undefined> {
    const [post] = await db.select().from(posts).where(eq(posts.id, postId));
    if (!post) return undefined;
    const currentLikes = post.likes || [];
    const newLikes = currentLikes.includes(userId)
      ? currentLikes.filter(id => id !== userId)
      : [...currentLikes, userId];
    const [updated] = await db.update(posts).set({ likes: newLikes }).where(eq(posts.id, postId)).returning();
    return updated;
  }

  async getCommentsByPost(postId: string): Promise<Comment[]> {
    return db.select().from(comments).where(eq(comments.postId, postId)).orderBy(asc(comments.createdAt));
  }

  async createComment(comment: InsertComment): Promise<Comment> {
    const [result] = await db.insert(comments).values(comment).returning();
    return result;
  }

  async getEventsByOrganization(orgId: string): Promise<Event[]> {
    return db.select().from(events).where(eq(events.organizationId, orgId)).orderBy(asc(events.date));
  }

  async createEvent(event: InsertEvent): Promise<Event> {
    const [result] = await db.insert(events).values(event).returning();
    return result;
  }

  async toggleAttendee(eventId: string, userId: string): Promise<Event | undefined> {
    const [event] = await db.select().from(events).where(eq(events.id, eventId));
    if (!event) return undefined;
    const currentAttendees = event.attendees || [];
    const newAttendees = currentAttendees.includes(userId)
      ? currentAttendees.filter(id => id !== userId)
      : [...currentAttendees, userId];
    const [updated] = await db.update(events).set({ attendees: newAttendees }).where(eq(events.id, eventId)).returning();
    return updated;
  }

  async getMessagesBetweenUsers(userId1: string, userId2: string): Promise<Message[]> {
    return db.select().from(messages).where(
      or(
        and(eq(messages.senderId, userId1), eq(messages.receiverId, userId2)),
        and(eq(messages.senderId, userId2), eq(messages.receiverId, userId1))
      )
    ).orderBy(asc(messages.createdAt));
  }

  async getConversations(userId: string): Promise<{ user: User; lastMessage: Message; unreadCount: number }[]> {
    const allMessages = await db.select().from(messages).where(
      or(eq(messages.senderId, userId), eq(messages.receiverId, userId))
    ).orderBy(desc(messages.createdAt));

    const conversationMap = new Map<string, Message>();
    const unreadCounts = new Map<string, number>();

    for (const msg of allMessages) {
      const otherId = msg.senderId === userId ? msg.receiverId : msg.senderId;
      if (!conversationMap.has(otherId)) {
        conversationMap.set(otherId, msg);
      }
      if (msg.receiverId === userId && !msg.read) {
        unreadCounts.set(otherId, (unreadCounts.get(otherId) || 0) + 1);
      }
    }

    const results = [];
    for (const [otherId, lastMessage] of conversationMap) {
      const user = await this.getUser(otherId);
      if (user) {
        results.push({
          user,
          lastMessage,
          unreadCount: unreadCounts.get(otherId) || 0,
        });
      }
    }

    return results;
  }

  async createMessage(message: InsertMessage): Promise<Message> {
    const [result] = await db.insert(messages).values(message).returning();
    return result;
  }

  async markMessagesAsRead(senderId: string, receiverId: string): Promise<void> {
    await db.update(messages).set({ read: true }).where(
      and(eq(messages.senderId, senderId), eq(messages.receiverId, receiverId))
    );
  }

  async getDonationsByOrganization(orgId: string): Promise<Donation[]> {
    return db.select().from(donations).where(eq(donations.organizationId, orgId)).orderBy(desc(donations.createdAt));
  }

  async createDonation(donation: InsertDonation): Promise<Donation> {
    const [result] = await db.insert(donations).values(donation).returning();
    return result;
  }

  async getDonationsByUser(userId: string): Promise<Donation[]> {
    return db.select().from(donations).where(eq(donations.donorId, userId)).orderBy(desc(donations.createdAt));
  }

  async getAllUsers(): Promise<User[]> {
    return db.select().from(users).orderBy(asc(users.firstName));
  }

  async getAllPosts(): Promise<Post[]> {
    return db.select().from(posts).orderBy(desc(posts.createdAt));
  }

  async getAllDonations(): Promise<Donation[]> {
    return db.select().from(donations).orderBy(desc(donations.createdAt));
  }

  async getAllEvents(): Promise<Event[]> {
    return db.select().from(events).orderBy(desc(events.date));
  }

  async deleteAllPostsByOrganization(orgId: string): Promise<void> {
    const orgPosts = await db.select({ id: posts.id }).from(posts).where(eq(posts.organizationId, orgId));
    for (const p of orgPosts) {
      await db.delete(comments).where(eq(comments.postId, p.id));
    }
    await db.delete(posts).where(eq(posts.organizationId, orgId));
  }

  async deleteAllEventsByOrganization(orgId: string): Promise<void> {
    await db.delete(events).where(eq(events.organizationId, orgId));
  }

  async deleteUser(id: string): Promise<void> {
    await db.delete(joinRequests).where(eq(joinRequests.userId, id));
    await db.delete(userOrganizations).where(eq(userOrganizations.userId, id));
    await db.delete(comments).where(eq(comments.authorId, id));
    await db.delete(messages).where(or(eq(messages.senderId, id), eq(messages.receiverId, id)));
    await db.delete(donations).where(eq(donations.donorId, id));
    const userPosts = await db.select({ id: posts.id }).from(posts).where(eq(posts.authorId, id));
    for (const p of userPosts) {
      await db.delete(comments).where(eq(comments.postId, p.id));
    }
    await db.delete(posts).where(eq(posts.authorId, id));
    await db.delete(users).where(eq(users.id, id));
  }

  async getChildOrganizations(parentOrgId: string): Promise<Organization[]> {
    return db.select().from(organizations).where(eq(organizations.parentOrganizationId, parentOrgId));
  }

  async getUserOrganizations(userId: string): Promise<UserOrganization[]> {
    return db.select().from(userOrganizations).where(eq(userOrganizations.userId, userId));
  }

  async addUserToOrganization(data: InsertUserOrganization): Promise<UserOrganization> {
    const [result] = await db.insert(userOrganizations).values(data).returning();
    return result;
  }

  async removeUserFromOrganization(userId: string, orgId: string): Promise<void> {
    await db.delete(userOrganizations).where(
      and(eq(userOrganizations.userId, userId), eq(userOrganizations.organizationId, orgId))
    );
  }

  async setResetToken(email: string, token: string, expiry: Date): Promise<User | undefined> {
    const [user] = await db
      .update(users)
      .set({ resetToken: token, resetTokenExpiry: expiry })
      .where(eq(users.email, email))
      .returning();
    return user;
  }

  async getUserByResetToken(token: string): Promise<User | undefined> {
    const [user] = await db
      .select()
      .from(users)
      .where(
        and(
          eq(users.resetToken, token),
          sql`${users.resetTokenExpiry} > NOW()`
        )
      );
    return user;
  }

  async clearResetToken(userId: string): Promise<void> {
    await db
      .update(users)
      .set({ resetToken: null, resetTokenExpiry: null })
      .where(eq(users.id, userId));
  }

  async getOrganizationByInviteCode(inviteCode: string): Promise<Organization | undefined> {
    const [org] = await db.select().from(organizations).where(eq(organizations.inviteCode, inviteCode));
    return org;
  }

  async createJoinRequest(data: InsertJoinRequest): Promise<JoinRequest> {
    const [result] = await db.insert(joinRequests).values(data).returning();
    return result;
  }

  async getJoinRequestsByOrganization(orgId: string): Promise<JoinRequest[]> {
    return db.select().from(joinRequests).where(eq(joinRequests.organizationId, orgId)).orderBy(desc(joinRequests.requestedAt));
  }

  async getJoinRequestsByUser(userId: string): Promise<JoinRequest[]> {
    return db.select().from(joinRequests).where(eq(joinRequests.userId, userId)).orderBy(desc(joinRequests.requestedAt));
  }

  async getJoinRequestByUserAndOrg(userId: string, orgId: string): Promise<JoinRequest | undefined> {
    const [result] = await db.select().from(joinRequests).where(
      and(eq(joinRequests.userId, userId), eq(joinRequests.organizationId, orgId))
    );
    return result;
  }

  async getJoinRequest(id: string): Promise<JoinRequest | undefined> {
    const [result] = await db.select().from(joinRequests).where(eq(joinRequests.id, id));
    return result;
  }

  async updateJoinRequest(id: string, data: Partial<JoinRequest>): Promise<JoinRequest | undefined> {
    const [result] = await db.update(joinRequests).set(data).where(eq(joinRequests.id, id)).returning();
    return result;
  }

  async createSupportTicket(data: InsertSupportTicket): Promise<SupportTicket> {
    const [ticket] = await db.insert(supportTickets).values(data).returning();
    return ticket;
  }

  async getSupportTicketsBySubmitter(userId: string): Promise<SupportTicket[]> {
    return db.select().from(supportTickets).where(eq(supportTickets.submitterId, userId)).orderBy(desc(supportTickets.createdAt));
  }

  async getSupportTicketsByOrganization(orgId: string): Promise<SupportTicket[]> {
    return db.select().from(supportTickets).where(eq(supportTickets.organizationId, orgId)).orderBy(desc(supportTickets.createdAt));
  }

  async getAllSupportTickets(): Promise<SupportTicket[]> {
    return db.select().from(supportTickets).orderBy(desc(supportTickets.createdAt));
  }

  async getSupportTicket(id: string): Promise<SupportTicket | undefined> {
    const [ticket] = await db.select().from(supportTickets).where(eq(supportTickets.id, id));
    return ticket;
  }

  async updateSupportTicket(id: string, data: Partial<SupportTicket>): Promise<SupportTicket | undefined> {
    const [ticket] = await db.update(supportTickets).set({ ...data, updatedAt: new Date() }).where(eq(supportTickets.id, id)).returning();
    return ticket;
  }

  async logActivity(data: InsertUserActivityLog): Promise<UserActivityLog> {
    const [log] = await db.insert(userActivityLogs).values(data).returning();
    return log;
  }

  async getActivityLogsSince(since: Date): Promise<UserActivityLog[]> {
    const { gte } = await import("drizzle-orm");
    return db.select().from(userActivityLogs).where(gte(userActivityLogs.createdAt, since)).orderBy(desc(userActivityLogs.createdAt));
  }

  async getAllEmailTemplates(): Promise<EmailTemplate[]> {
    return db.select().from(emailTemplates).orderBy(asc(emailTemplates.name));
  }

  async getEmailTemplate(id: string): Promise<EmailTemplate | undefined> {
    const [template] = await db.select().from(emailTemplates).where(eq(emailTemplates.id, id));
    return template;
  }

  async getEmailTemplateByType(templateType: string): Promise<EmailTemplate | undefined> {
    const [template] = await db.select().from(emailTemplates).where(eq(emailTemplates.templateType, templateType));
    return template;
  }

  async updateEmailTemplate(id: string, data: Partial<EmailTemplate>): Promise<EmailTemplate | undefined> {
    const [template] = await db.update(emailTemplates).set({ ...data, updatedAt: new Date() }).where(eq(emailTemplates.id, id)).returning();
    return template;
  }
}

export const storage = new DatabaseStorage();
