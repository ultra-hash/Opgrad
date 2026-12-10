"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

// ─── Form schema (projectId is injected server-side / on submit) ─────────────

const issueFormSchema = z.object({
  type: z.enum(["EPIC", "STORY", "TASK", "BUG", "SUBTASK"]),
  title: z
    .string()
    .min(1, "Title is required")
    .max(500, "Title must be 500 characters or less"),
  summary: z.string().max(200, "Summary must be 200 characters or less"),
  description: z.string(),
  priority: z.enum(["BLOCKER", "CRITICAL", "HIGH", "MEDIUM", "LOW"]),
  status: z.enum(["BACKLOG", "TO_DO", "IN_PROGRESS", "IN_REVIEW", "DONE", "CLOSED"]),
  assigneeId: z.string(),
  reporterId: z.string(),
  parentIssueId: z.string(),
  releaseId: z.string(),
  labelsText: z.string(),
  storyPoints: z
    .string()
    .refine(
      (v) => v === "" || (/^\d+$/.test(v) && parseInt(v, 10) > 0),
      "Story points must be a positive whole number"
    ),
  dueDate: z.string(),
});

type IssueFormInput = z.infer<typeof issueFormSchema>;

interface NewIssueFormProps {
  projectId: string;
  projectKey: string;
  /** All users of the app (assignees and reporters are users) */
  users: { id: string; name: string }[];
  /** Defaults the reporter field to the signed-in user */
  currentUserId: string;
  /** Existing issues in this project that can act as parents */
  parentCandidates: { id: string; displayId: string; title: string; type: string }[];
  /** Pre-created releases of this project */
  releases: { id: string; name: string }[];
}

const TYPE_OPTIONS = [
  { value: "TASK", label: "📋 Task" },
  { value: "BUG", label: "🐛 Bug" },
  { value: "STORY", label: "📖 Story" },
  { value: "EPIC", label: "🔷 Epic" },
  { value: "SUBTASK", label: "📌 Sub-task" },
] as const;

const PRIORITY_OPTIONS = ["BLOCKER", "CRITICAL", "HIGH", "MEDIUM", "LOW"] as const;
const STATUS_OPTIONS = [
  "BACKLOG",
  "TO_DO",
  "IN_PROGRESS",
  "IN_REVIEW",
  "DONE",
  "CLOSED",
] as const;

// ─── Component ───────────────────────────────────────────────────────────────

export function NewIssueForm({ projectId, projectKey, users, currentUserId, parentCandidates, releases }: NewIssueFormProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<IssueFormInput>({
    resolver: zodResolver(issueFormSchema),
    defaultValues: {
      type: "TASK",
      title: "",
      summary: "",
      description: "",
      priority: "MEDIUM",
      status: "BACKLOG",
      assigneeId: "",
      reporterId: currentUserId,
      parentIssueId: "",
      releaseId: "",
      labelsText: "",
      storyPoints: "",
      dueDate: "",
    },
  });

  async function onSubmit(data: IssueFormInput) {
    setServerError(null);
    try {
      const res = await fetch("/api/issues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          type: data.type,
          title: data.title,
          summary: data.summary || undefined,
          description: data.description || undefined,
          priority: data.priority,
          status: data.status,
          assigneeId: data.assigneeId || undefined,
          reporterId: data.reporterId || undefined,
          parentIssueId: data.parentIssueId || undefined,
          releaseId: data.releaseId || undefined,
          labels: data.labelsText
            .split(",")
            .map((l) => l.trim())
            .filter(Boolean),
          storyPoints: data.storyPoints ? parseInt(data.storyPoints, 10) : undefined,
          dueDate: data.dueDate ? new Date(data.dueDate).toISOString() : undefined,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        const message = Array.isArray(body?.error)
          ? body.error.map((e: { message: string }) => e.message).join(", ")
          : body?.error || "Failed to create issue";
        setServerError(message);
        return;
      }

      const issue = await res.json();
      router.push(`/issue/${issue.displayId}`);
      router.refresh();
    } catch {
      setServerError("Network error. Please try again.");
    }
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-6 rounded-lg border bg-card p-6"
      noValidate
    >
      {serverError && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-300">
          {serverError}
        </div>
      )}

      {/* Type + Title */}
      <div className="grid gap-6 sm:grid-cols-[160px_1fr]">
        <div>
          <label
            htmlFor="type"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            Type
          </label>
          <select
            id="type"
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
            {...register("type")}
          >
            {TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="title"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            Title <span className="text-red-500">*</span>
          </label>
          <input
            id="title"
            type="text"
            placeholder="e.g. Login page returns 500 on invalid credentials"
            maxLength={500}
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
            {...register("title")}
          />
          {errors.title && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {errors.title.message}
            </p>
          )}
        </div>
      </div>

      {/* Summary */}
      <div>
        <label
          htmlFor="summary"
          className="mb-1.5 block text-sm font-medium text-foreground"
        >
          Summary{" "}
          <span className="text-xs text-muted-foreground">(optional)</span>
        </label>
        <input
          id="summary"
          type="text"
          placeholder="One-line summary shown in lists and cards"
          maxLength={200}
          className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
          {...register("summary")}
        />
        {errors.summary && (
          <p className="mt-1 text-xs text-red-600 dark:text-red-400">
            {errors.summary.message}
          </p>
        )}
      </div>

      {/* Description */}
      <div>
        <label
          htmlFor="description"
          className="mb-1.5 block text-sm font-medium text-foreground"
        >
          Description{" "}
          <span className="text-xs text-muted-foreground">(optional)</span>
        </label>
        <textarea
          id="description"
          rows={5}
          placeholder="Steps to reproduce, expected behavior, context…"
          className="w-full resize-none rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
          {...register("description")}
        />
      </div>

      {/* Priority / Status / Assignee */}
      <div className="grid gap-6 sm:grid-cols-3">
        <div>
          <label
            htmlFor="priority"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            Priority
          </label>
          <select
            id="priority"
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
            {...register("priority")}
          >
            {PRIORITY_OPTIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="status"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            Status
          </label>
          <select
            id="status"
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
            {...register("status")}
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="assigneeId"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            Assignee
          </label>
          <select
            id="assigneeId"
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
            {...register("assigneeId")}
          >
            <option value="">Unassigned</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Reporter */}
      <div className="grid gap-6 sm:grid-cols-3">
        <div>
          <label
            htmlFor="reporterId"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            Reporter
          </label>
          <select
            id="reporterId"
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
            {...register("reporterId")}
          >
            <option value="">Unspecified</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-muted-foreground">
            Defaults to you; the person reporting the issue.
          </p>
        </div>

        {/* Parent issue (tree structure) */}
        <div>
          <label
            htmlFor="parentIssueId"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            Parent Issue
          </label>
          <select
            id="parentIssueId"
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
            {...register("parentIssueId")}
          >
            <option value="">None (top level)</option>
            {parentCandidates.map((issue) => (
              <option key={issue.id} value={issue.id}>
                {issue.displayId} — {issue.title}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-muted-foreground">
            Nest this issue under an existing one (epic, story, or task).
          </p>
        </div>

        {/* Release */}
        <div>
          <label
            htmlFor="releaseId"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            Release
          </label>
          <select
            id="releaseId"
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
            {...register("releaseId")}
          >
            <option value="">No release</option>
            {releases.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-muted-foreground">
            Tag this issue with one pre-created release.
          </p>
        </div>
      </div>

      {/* Labels / Story Points / Due Date */}
      <div className="grid gap-6 sm:grid-cols-3">
        <div>
          <label
            htmlFor="labelsText"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            Labels{" "}
            <span className="text-xs text-muted-foreground">(optional)</span>
          </label>
          <input
            id="labelsText"
            type="text"
            placeholder="frontend, auth"
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
            {...register("labelsText")}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Comma-separated.
          </p>
        </div>

        <div>
          <label
            htmlFor="storyPoints"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            Story Points{" "}
            <span className="text-xs text-muted-foreground">(optional)</span>
          </label>
          <input
            id="storyPoints"
            type="number"
            min={1}
            placeholder="e.g. 3"
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
            {...register("storyPoints")}
          />
          {errors.storyPoints && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {errors.storyPoints.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="dueDate"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            Due Date{" "}
            <span className="text-xs text-muted-foreground">(optional)</span>
          </label>
          <input
            id="dueDate"
            type="date"
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
            {...register("dueDate")}
          />
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between border-t pt-4">
        <p className="font-mono text-xs text-muted-foreground">
          {projectKey}-&lt;next&gt;
        </p>
        <div className="flex items-center gap-3">
          <Link
            href={`/project/${projectKey}`}
            className="rounded-md px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
          >
            {isSubmitting ? "Creating…" : "Create Issue"}
          </button>
        </div>
      </div>
    </form>
  );
}