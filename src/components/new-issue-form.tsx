"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";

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
  repositoryId: z.string(),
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
  /** Members of this project — the only valid assignees */
  members: { id: string; name: string }[];
  /** All users of the app (reporters are not restricted) */
  users: { id: string; name: string }[];
  /** Defaults the reporter field to the signed-in user */
  currentUserId: string;
  /** Existing issues in this project that can act as parents */
  parentCandidates: { id: string; displayId: string; title: string; type: string }[];
  /** Pre-created releases of this project */
  releases: { id: string; name: string }[];
  /** Repositories linked to this project */
  repositories: { id: string; name: string; provider: string }[];
  /** Pre-selected repository for new issues (from project settings) */
  defaultRepositoryId: string | null;
}

const TYPE_OPTIONS = [
  { value: "TASK", label: "Task" },
  { value: "BUG", label: "Bug" },
  { value: "STORY", label: "Story" },
  { value: "EPIC", label: "Epic" },
  { value: "SUBTASK", label: "Sub-task" },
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

// Radix Select forbids "" item values — sentinels stand in for "empty"
const UNASSIGNED = "__unassigned__";
const UNSPECIFIED = "__unspecified__";
const NO_PARENT = "__none__";
const NO_RELEASE = "__none__";
const NO_REPOSITORY = "__none__";

const PROVIDER_LABELS: Record<string, string> = {
  GITHUB: "GitHub",
  FORGEJO: "Forgejo",
};

// ─── Component ───────────────────────────────────────────────────────────────

export function NewIssueForm({ projectId, projectKey, members, users, currentUserId, parentCandidates, releases, repositories, defaultRepositoryId }: NewIssueFormProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  // Pre-select the project's default repository when it is still linked
  const initialRepository =
    defaultRepositoryId && repositories.some((r) => r.id === defaultRepositoryId)
      ? defaultRepositoryId
      : NO_REPOSITORY;

  const {
    register,
    handleSubmit,
    setValue,
    watch,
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
      assigneeId: UNASSIGNED,
      reporterId: currentUserId,
      parentIssueId: NO_PARENT,
      releaseId: NO_RELEASE,
      repositoryId: initialRepository,
      labelsText: "",
      storyPoints: "",
      dueDate: "",
    },
  });

  const type = watch("type");
  const priority = watch("priority");
  const status = watch("status");
  const assigneeId = watch("assigneeId");
  const reporterId = watch("reporterId");
  const parentIssueId = watch("parentIssueId");
  const releaseId = watch("releaseId");
  const repositoryId = watch("repositoryId");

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
          assigneeId: data.assigneeId === UNASSIGNED ? undefined : data.assigneeId,
          reporterId: data.reporterId === UNSPECIFIED ? undefined : data.reporterId,
          parentIssueId: data.parentIssueId === NO_PARENT ? undefined : data.parentIssueId,
          releaseId: data.releaseId === NO_RELEASE ? undefined : data.releaseId,
          repositoryId:
            data.repositoryId === NO_REPOSITORY ? undefined : data.repositoryId,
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
      className="space-y-6 rounded-xl border bg-card p-6"
      noValidate
    >
      {serverError && (
        <Alert variant="destructive">
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      )}

      {/* Type + Title */}
      <div className="grid gap-6 sm:grid-cols-[160px_1fr]">
        <div>
          <Label htmlFor="type" className="mb-1.5 block">
            Type
          </Label>
          <Select value={type} onValueChange={(v) => setValue("type", v as IssueFormInput["type"])}>
            <SelectTrigger id="type" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TYPE_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label htmlFor="title" className="mb-1.5 block">
            Title <span className="text-danger">*</span>
          </Label>
          <Input
            id="title"
            type="text"
            placeholder="e.g. Login page returns 500 on invalid credentials"
            maxLength={500}
            aria-invalid={!!errors.title}
            {...register("title")}
          />
          {errors.title && (
            <p className="mt-1 text-xs text-danger">{errors.title.message}</p>
          )}
        </div>
      </div>

      {/* Summary */}
      <div>
        <Label htmlFor="summary" className="mb-1.5 block">
          Summary{" "}
          <span className="text-xs text-muted-foreground">(optional)</span>
        </Label>
        <Input
          id="summary"
          type="text"
          placeholder="One-line summary shown in lists and cards"
          maxLength={200}
          {...register("summary")}
        />
        {errors.summary && (
          <p className="mt-1 text-xs text-danger">{errors.summary.message}</p>
        )}
      </div>

      {/* Description */}
      <div>
        <Label htmlFor="description" className="mb-1.5 block">
          Description{" "}
          <span className="text-xs text-muted-foreground">(optional)</span>
        </Label>
        <Textarea
          id="description"
          rows={5}
          placeholder="Steps to reproduce, expected behavior, context…"
          className="resize-none"
          {...register("description")}
        />
      </div>

      {/* Priority / Status / Assignee */}
      <div className="grid gap-6 sm:grid-cols-3">
        <div>
          <Label htmlFor="priority" className="mb-1.5 block">
            Priority
          </Label>
          <Select value={priority} onValueChange={(v) => setValue("priority", v as IssueFormInput["priority"])}>
            <SelectTrigger id="priority" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PRIORITY_OPTIONS.map((p) => (
                <SelectItem key={p} value={p}>
                  {p}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label htmlFor="status" className="mb-1.5 block">
            Status
          </Label>
          <Select value={status} onValueChange={(v) => setValue("status", v as IssueFormInput["status"])}>
            <SelectTrigger id="status" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((s) => (
                <SelectItem key={s} value={s}>
                  {s.replace(/_/g, " ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label htmlFor="assigneeId" className="mb-1.5 block">
            Assignee
          </Label>
          <Select value={assigneeId} onValueChange={(v) => setValue("assigneeId", v)}>
            <SelectTrigger id="assigneeId" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={UNASSIGNED}>Unassigned</SelectItem>
              {members.map((u) => (
                <SelectItem key={u.id} value={u.id}>
                  {u.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="mt-1 text-xs text-muted-foreground">
            Only members of this project can be assigned.
          </p>
        </div>
      </div>

      {/* Reporter */}
      <div className="grid gap-6 sm:grid-cols-3">
        <div>
          <Label htmlFor="reporterId" className="mb-1.5 block">
            Reporter
          </Label>
          <Select value={reporterId} onValueChange={(v) => setValue("reporterId", v)}>
            <SelectTrigger id="reporterId" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={UNSPECIFIED}>Unspecified</SelectItem>
              {users.map((u) => (
                <SelectItem key={u.id} value={u.id}>
                  {u.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="mt-1 text-xs text-muted-foreground">
            Defaults to you; the person reporting the issue.
          </p>
        </div>

        {/* Parent issue (tree structure) */}
        <div>
          <Label htmlFor="parentIssueId" className="mb-1.5 block">
            Parent Issue
          </Label>
          <Select value={parentIssueId} onValueChange={(v) => setValue("parentIssueId", v)}>
            <SelectTrigger id="parentIssueId" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_PARENT}>None (top level)</SelectItem>
              {parentCandidates.map((issue) => (
                <SelectItem key={issue.id} value={issue.id}>
                  {issue.displayId} — {issue.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="mt-1 text-xs text-muted-foreground">
            Nest this issue under an existing one (epic, story, or task).
          </p>
        </div>

        {/* Release */}
        <div>
          <Label htmlFor="releaseId" className="mb-1.5 block">
            Release
          </Label>
          <Select value={releaseId} onValueChange={(v) => setValue("releaseId", v)}>
            <SelectTrigger id="releaseId" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_RELEASE}>No release</SelectItem>
              {releases.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {r.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="mt-1 text-xs text-muted-foreground">
            Tag this issue with one pre-created release.
          </p>
        </div>
      </div>

      {/* Repository */}
      {repositories.length > 0 && (
        <div className="grid gap-6 sm:grid-cols-3">
          <div>
            <Label htmlFor="repositoryId">Repository</Label>
            <Select value={repositoryId} onValueChange={(v) => setValue("repositoryId", v)}>
              <SelectTrigger id="repositoryId" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_REPOSITORY}>No repository</SelectItem>
                {repositories.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name} · {PROVIDER_LABELS[r.provider] ?? r.provider}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="mt-1 text-xs text-muted-foreground">
              Defaults to the project&apos;s default repository; you can change
              it on the issue later.
            </p>
          </div>
        </div>
      )}

      {/* Labels / Story Points / Due Date */}
      <div className="grid gap-6 sm:grid-cols-3">
        <div>
          <Label htmlFor="labelsText" className="mb-1.5 block">
            Labels{" "}
            <span className="text-xs text-muted-foreground">(optional)</span>
          </Label>
          <Input
            id="labelsText"
            type="text"
            placeholder="frontend, auth"
            {...register("labelsText")}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Comma-separated.
          </p>
        </div>

        <div>
          <Label htmlFor="storyPoints" className="mb-1.5 block">
            Story Points{" "}
            <span className="text-xs text-muted-foreground">(optional)</span>
          </Label>
          <Input
            id="storyPoints"
            type="number"
            min={1}
            placeholder="e.g. 3"
            aria-invalid={!!errors.storyPoints}
            {...register("storyPoints")}
          />
          {errors.storyPoints && (
            <p className="mt-1 text-xs text-danger">
              {errors.storyPoints.message}
            </p>
          )}
        </div>

        <div>
          <Label htmlFor="dueDate" className="mb-1.5 block">
            Due Date{" "}
            <span className="text-xs text-muted-foreground">(optional)</span>
          </Label>
          <Input
            id="dueDate"
            type="date"
            className="[color-scheme:dark]"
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
          <Button asChild variant="ghost">
            <Link href={`/project/${projectKey}`}>Cancel</Link>
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Creating…" : "Create Issue"}
          </Button>
        </div>
      </div>
    </form>
  );
}