import { z } from "zod";

// ─── User ────────────────────────────────────────────────────────────────────

export const createUserSchema = z.object({
  email: z.email("Invalid email address"),
  name: z.string().min(1, "Name is required").max(100),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(["ADMIN", "MEMBER", "GUEST"]).default("MEMBER"),
});
export type CreateUserInput = z.infer<typeof createUserSchema>;

export const updateUserSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  avatarUrl: z.string().url().nullable().optional(),
  role: z.enum(["ADMIN", "MEMBER", "GUEST"]).optional(),
});
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

// ─── Project ─────────────────────────────────────────────────────────────────

export const createProjectSchema = z.object({
  key: z.string().min(2, "Key must be at least 2 characters").max(10).toUpperCase(),
  name: z.string().min(1, "Project name is required").max(200),
  description: z.string().max(1000).optional(),
  icon: z.string().max(50).optional(),
  leadId: z.uuid().optional(),
});
export type CreateProjectInput = z.infer<typeof createProjectSchema>;

// ─── Issue ───────────────────────────────────────────────────────────────────

export const createIssueSchema = z.object({
  projectId: z.uuid(),
  parentIssueId: z.uuid().optional(),
  type: z.enum(["EPIC", "STORY", "TASK", "BUG", "SUBTASK"]).default("TASK"),
  title: z.string().min(1, "Title is required").max(500),
  description: z.string().optional(),
  summary: z.string().max(200).optional(),
  priority: z.enum(["BLOCKER", "CRITICAL", "HIGH", "MEDIUM", "LOW"]).default("MEDIUM"),
  status: z.enum(["BACKLOG", "TO_DO", "IN_PROGRESS", "IN_REVIEW", "DONE", "CLOSED"]).default("BACKLOG"),
  assigneeId: z.uuid().optional(),
  reporterId: z.uuid().optional(),
  labels: z.array(z.string()).default([]),
  releaseId: z.uuid().optional(),
  repositoryId: z.uuid().optional(),
  storyPoints: z.number().int().positive().optional(),
  dueDate: z.iso.datetime().optional(),
  sortOrder: z.number().default(0),
});
export type CreateIssueInput = z.infer<typeof createIssueSchema>;

export const updateIssueSchema = z.object({
  title: z.string().max(500).optional(),
  description: z.string().optional(),
  summary: z.string().max(200).optional(),
  priority: z.enum(["BLOCKER", "CRITICAL", "HIGH", "MEDIUM", "LOW"]).optional(),
  status: z.enum(["BACKLOG", "TO_DO", "IN_PROGRESS", "IN_REVIEW", "DONE", "CLOSED"]).optional(),
  assigneeId: z.uuid().nullable().optional(),
  labels: z.array(z.string()).optional(),
  releaseId: z.uuid().nullable().optional(),
  repositoryId: z.uuid().nullable().optional(),
  storyPoints: z.number().int().positive().nullable().optional(),
  dueDate: z.iso.datetime().nullable().optional(),
  sortOrder: z.number().optional(),
});
export type UpdateIssueInput = z.infer<typeof updateIssueSchema>;

// ─── Comment ─────────────────────────────────────────────────────────────────

export const createCommentSchema = z.object({
  issueId: z.uuid(),
  body: z.string().min(1, "Comment is required").max(10000),
  parentCommentId: z.uuid().optional(),
});
export type CreateCommentInput = z.infer<typeof createCommentSchema>;

// ─── Sprint ──────────────────────────────────────────────────────────────────

export const createSprintSchema = z.object({
  projectId: z.uuid(),
  name: z.string().min(1, "Sprint name is required").max(100),
  status: z.enum(["PLANNING", "ACTIVE", "COMPLETED", "CANCELLED"]).optional(),
  startDate: z.iso.date().optional(),
  endDate: z.iso.date().optional(),
  goal: z.string().max(500).optional(),
});
export type CreateSprintInput = z.infer<typeof createSprintSchema>;

export const updateSprintSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  status: z.enum(["PLANNING", "ACTIVE", "COMPLETED", "CANCELLED"]).optional(),
  startDate: z.iso.date().nullable().optional(),
  endDate: z.iso.date().nullable().optional(),
  goal: z.string().max(500).nullable().optional(),
});
export type UpdateSprintInput = z.infer<typeof updateSprintSchema>;


// --- Auth -------------------------------------------------------------------

export const loginSchema = z.object({
  email: z.email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  email: z.email("Invalid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(100),
});
export type RegisterInput = z.infer<typeof registerSchema>;
