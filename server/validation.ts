import { z } from "zod";

export const registerSchema = z.object({
  username: z.string().min(2, "Username must be at least 2 characters").max(50).regex(/^[a-zA-Z0-9_.-]+$/, "Username can only contain letters, numbers, underscores, dots, and hyphens"),
  password: z.string().min(6, "Password must be at least 6 characters").max(128),
  email: z.string().email("Invalid email address").max(255),
  firstName: z.string().min(1, "First name is required").max(100).trim(),
  lastName: z.string().min(1, "Last name is required").max(100).trim(),
  inviteCode: z.string().max(50).optional(),
  status: z.enum(["student", "alumni"]).optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email("Invalid email address"),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, "Token is required"),
  password: z.string().min(6, "Password must be at least 6 characters").max(128),
});

export const createCommentSchema = z.object({
  postId: z.string().uuid("Invalid post ID"),
  content: z.string().min(1, "Comment cannot be empty").max(5000),
});

export const createEventSchema = z.object({
  title: z.string().min(1, "Title is required").max(200),
  description: z.string().min(1, "Description is required").max(5000),
  date: z.string().min(1, "Date is required"),
  time: z.string().min(1, "Time is required"),
  location: z.string().min(1, "Location is required").max(500),
  image: z.string().max(500).nullable().optional(),
  organizationId: z.string().uuid("Invalid organization ID"),
  eventType: z.enum(["everyone", "students", "alumni"]).optional().default("everyone"),
  isVirtual: z.boolean().optional().default(false),
  meetingLink: z.string().url().max(500).nullable().optional(),
});

export const createDonationSchema = z.object({
  organizationId: z.string().uuid("Invalid organization ID"),
  amount: z.number().int().positive("Amount must be a positive number"),
  isRecurring: z.boolean().optional().default(false),
  message: z.string().max(1000).nullable().optional(),
});

export const createMessageSchema = z.object({
  receiverId: z.string().uuid("Invalid receiver ID"),
  content: z.string().min(1, "Message cannot be empty").max(10000),
});

export const createPostSchema = z.object({
  content: z.string().min(1, "Content is required").max(10000),
  organizationId: z.string().uuid("Invalid organization ID"),
  topic: z.enum(["main", "announcements", "help-needed", "shout-out"]).optional().default("main"),
  images: z.array(z.string()).max(4).nullable().optional(),
});

export const adminUpdateOrgSchema = z.object({
  organizationId: z.string().uuid("Invalid organization ID").nullable().optional(),
});

export const adminParentOrgSchema = z.object({
  parentOrganizationId: z.string().uuid("Invalid organization ID").nullable().optional(),
});

export const loginSchema = z.object({
  username: z.string().min(1, "Username is required").max(50),
  password: z.string().min(1, "Password is required").max(128),
});

export const updateUserSchema = z.object({
  firstName: z.string().min(1).max(100).trim().optional(),
  lastName: z.string().min(1).max(100).trim().optional(),
  bio: z.string().max(2000).nullable().optional(),
  title: z.string().max(200).nullable().optional(),
  major: z.string().max(200).nullable().optional(),
  graduationYear: z.number().int().min(1900).max(2100).nullable().optional(),
  pronouns: z.string().max(50).nullable().optional(),
  location: z.string().max(200).nullable().optional(),
  isMentorAvailable: z.boolean().optional(),
  avatar: z.string().max(500).nullable().optional(),
  resume: z.string().max(500).nullable().optional(),
  experience: z.array(z.object({
    title: z.string().max(200),
    company: z.string().max(200),
    startDate: z.string().max(20),
    endDate: z.string().max(20),
    description: z.string().max(2000),
    current: z.boolean(),
  })).nullable().optional(),
  socials: z.object({
    linkedin: z.string().max(500).optional(),
    github: z.string().max(500).optional(),
    twitter: z.string().max(500).optional(),
    instagram: z.string().max(500).optional(),
  }).nullable().optional(),
}).strict();

export const updateOrgSchema = z.object({
  name: z.string().min(1).max(200).trim().optional(),
  description: z.string().max(2000).nullable().optional(),
  address: z.string().max(500).nullable().optional(),
  primaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Must be a valid hex color").optional(),
  secondaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Must be a valid hex color").optional(),
  useStockColors: z.boolean().optional(),
}).strict();

export const updateEmailTemplateSchema = z.object({
  subject: z.string().min(1).max(500).trim().optional(),
  heading: z.string().min(1).max(200).trim().optional(),
  bodyHtml: z.string().min(1).max(50000).optional(),
  buttonText: z.string().max(100).trim().nullable().optional(),
  buttonColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Must be a valid hex color").optional(),
  isActive: z.boolean().optional(),
}).strict();

export const givingSettingsSchema = z.object({
  givingGoal: z.number().int().positive("Giving goal must be positive").optional(),
  givingYearType: z.enum(["calendar", "fiscal"]).optional(),
  fiscalYearStart: z.string().regex(/^\d{2}-\d{2}$/, "Must be in MM-DD format").optional(),
  fiscalYearEnd: z.string().regex(/^\d{2}-\d{2}$/, "Must be in MM-DD format").optional(),
});

export const adminRoleSchema = z.object({
  role: z.enum(["contributor", "admin", "super_admin"], { message: "Invalid role" }),
});

export const adminStatusSchema = z.object({
  status: z.enum(["student", "alumni"], { message: "Invalid status" }),
});

export const adminTierSchema = z.object({
  tier: z.enum(["basic", "professional", "enterprise"], { message: "Invalid tier" }),
  billingInterval: z.enum(["monthly", "annual"], { message: "Invalid billing interval" }).optional(),
});

export const joinRequestActionSchema = z.object({
  action: z.enum(["approved", "rejected"], { message: "Action must be 'approved' or 'rejected'" }),
});

export const createSupportTicketSchema = z.object({
  subject: z.string().min(3, "Subject must be at least 3 characters").max(200, "Subject too long").trim(),
  description: z.string().min(10, "Description must be at least 10 characters").max(5000, "Description too long").trim(),
  category: z.enum(["general", "bug", "account", "billing", "feature_request"], { message: "Invalid category" }),
  priority: z.enum(["low", "medium", "high", "urgent"], { message: "Invalid priority" }),
});

export const updateSupportTicketSchema = z.object({
  status: z.enum(["open", "in_progress", "resolved", "closed"]).optional(),
  adminNotes: z.string().max(5000).optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
});

export const uuidParamSchema = z.string().uuid("Invalid ID format");

export function validateBody<T>(schema: z.ZodSchema<T>, body: unknown): { success: true; data: T } | { success: false; error: string } {
  const result = schema.safeParse(body);
  if (!result.success) {
    const firstError = result.error.errors[0];
    return { success: false, error: firstError?.message || "Validation failed" };
  }
  return { success: true, data: result.data };
}
