"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  CaretRightIcon,
  PencilSimpleIcon,
  TrashIcon,
} from "@phosphor-icons/react/ssr";
import { toast } from "sonner";
import { DeleteButton } from "@/components/delete-button";
import {
  ReleaseIssuesTable,
  type ReleaseIssueRow,
} from "@/components/release-issues-table";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const SPRINT_STATUSES = ["PLANNING", "ACTIVE", "COMPLETED", "CANCELLED"] as const;

const sprintFormSchema = z
  .object({
    name: z.string().min(1, "Sprint name is required").max(100),
    status: z.enum(SPRINT_STATUSES),
    startDate: z.string(),
    endDate: z.string(),
    goal: z.string().max(500),
  })
  .refine((d) => !d.startDate || !d.endDate || d.endDate >= d.startDate, {
    message: "End date must be on or after the start date",
    path: ["endDate"],
  });

type SprintFormValues = z.infer<typeof sprintFormSchema>;

const EMPTY_FORM: SprintFormValues = {
  name: "",
  status: "PLANNING",
  startDate: "",
  endDate: "",
  goal: "",
};

const SPRINT_STATUS_STYLES: Record<string, string> = {
  PLANNING: "bg-muted text-muted-foreground",
  ACTIVE: "bg-info-soft text-info",
  COMPLETED: "bg-success-soft text-success",
  CANCELLED: "bg-danger-soft text-danger",
};

function statusStyle(status: string): string {
  return SPRINT_STATUS_STYLES[status] ?? "bg-muted text-muted-foreground";
}

export interface SprintData {
  id: string;
  name: string;
  status: string;
  startDate: string | null;
  endDate: string | null;
  goal: string | null;
  issueCount: number;
  /** Issues assigned to this sprint, rendered when the row is expanded */
  issues: ReleaseIssueRow[];
}

interface SprintsPanelProps {
  projectId: string;
  sprints: SprintData[];
  /** Signed-in users can create, edit, and delete sprints */
  canEdit: boolean;
  /** Valid assignees for the issue tables — members of this project */
  members: { id: string; name: string }[];
}

export function SprintsPanel({ projectId, sprints, canEdit, members }: SprintsPanelProps) {
  const router = useRouter();
  const [formOpen, setFormOpen] = useState(false);
  // The sprint being edited, or null when creating a new one
  const [editing, setEditing] = useState<SprintData | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Inline expansion: which sprint row shows its task list
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<SprintFormValues>({
    resolver: zodResolver(sprintFormSchema),
    defaultValues: EMPTY_FORM,
  });

  const status = watch("status");

  function openCreate() {
    setEditing(null);
    reset(EMPTY_FORM);
    setFormOpen(true);
  }

  function openEdit(sprint: SprintData) {
    setEditing(sprint);
    reset({
      name: sprint.name,
      status: sprint.status as SprintFormValues["status"],
      startDate: sprint.startDate ? sprint.startDate.slice(0, 10) : "",
      endDate: sprint.endDate ? sprint.endDate.slice(0, 10) : "",
      goal: sprint.goal ?? "",
    });
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditing(null);
    reset(EMPTY_FORM);
  }

  const onSubmit = handleSubmit(async (values) => {
    setIsSubmitting(true);
    try {
      const isEdit = editing !== null;
      const res = await fetch(
        isEdit ? `/api/sprints/${editing.id}` : "/api/sprints",
        {
          method: isEdit ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            isEdit
              ? {
                  name: values.name,
                  status: values.status,
                  startDate: values.startDate || null,
                  endDate: values.endDate || null,
                  goal: values.goal || null,
                }
              : {
                  projectId,
                  name: values.name,
                  status: values.status,
                  startDate: values.startDate || undefined,
                  endDate: values.endDate || undefined,
                  goal: values.goal || undefined,
                }
          ),
        }
      );
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        toast.error(
          res.status === 401
            ? "Please sign in to manage sprints."
            : typeof body?.error === "string"
              ? body.error
              : "Failed to save sprint"
        );
        return;
      }
      closeForm();
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  });

  return (
    <div className="space-y-4" data-testid="sprints-panel">
      {canEdit && !formOpen && (
        <Button
          type="button"
          onClick={openCreate}
          className="w-full justify-start gap-1.5 border-dashed border-border bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          + New Sprint
        </Button>
      )}

      {/* Create / edit form */}
      {canEdit && formOpen && (
        <form
          onSubmit={onSubmit}
          className="space-y-2 rounded-md border bg-muted/30 p-3"
          data-testid="sprint-form"
        >
          <p className="text-xs font-semibold">
            {editing ? `Edit "${editing.name}"` : "New Sprint"}
          </p>
          <div>
            <Label htmlFor="sprint-name" className="mb-1 block text-xs text-muted-foreground">
              Name
            </Label>
            <Input
              id="sprint-name"
              type="text"
              placeholder="Sprint 2 — Polish"
              className="h-8 text-sm"
              {...register("name")}
            />
            {errors.name && (
              <p className="mt-1 text-xs text-danger">{errors.name.message}</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label htmlFor="sprint-status" className="mb-1 block text-xs text-muted-foreground">
                Status
              </Label>
              <Select
                value={status}
                onValueChange={(v) => setValue("status", v as SprintFormValues["status"])}
              >
                <SelectTrigger id="sprint-status" size="sm" className="w-full text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SPRINT_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s.replace(/_/g, " ").toLowerCase()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="sprint-goal" className="mb-1 block text-xs text-muted-foreground">
                Goal (optional)
              </Label>
              <Input
                id="sprint-goal"
                type="text"
                placeholder="Sprint goal"
                className="h-8 text-sm"
                {...register("goal")}
              />
            </div>
            <div>
              <Label htmlFor="sprint-start" className="mb-1 block text-xs text-muted-foreground">
                Start date
              </Label>
              <Input
                id="sprint-start"
                type="date"
                className="h-8 text-sm [color-scheme:dark]"
                {...register("startDate")}
              />
            </div>
            <div>
              <Label htmlFor="sprint-end" className="mb-1 block text-xs text-muted-foreground">
                End date
              </Label>
              <Input
                id="sprint-end"
                type="date"
                className="h-8 text-sm [color-scheme:dark]"
                {...register("endDate")}
              />
              {errors.endDate && (
                <p className="mt-1 text-xs text-danger">{errors.endDate.message}</p>
              )}
            </div>
          </div>
          <div className="flex gap-2 pt-1">
            <Button type="submit" size="sm" disabled={isSubmitting}>
              {isSubmitting ? "Saving…" : editing ? "Save Changes" : "Create Sprint"}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={closeForm}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      {sprints.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No sprints yet.{canEdit ? " Create one to organize issues into iterations." : ""}
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b px-4 py-2.5 text-xs">
            <span className="font-mono text-muted-foreground">sprints</span>
            <span className="text-muted-foreground">{sprints.length} total</span>
          </div>
          <ul className="divide-y">
            {sprints.map((sprint) => {
              const expanded = expandedId === sprint.id;
              const done = sprint.issues.filter(
                (issue) => issue.status === "DONE" || issue.status === "CLOSED"
              ).length;
              const pct =
                sprint.issueCount === 0
                  ? 0
                  : sprint.status === "COMPLETED"
                    ? 100
                    : Math.round((done / sprint.issueCount) * 100);
              const dates =
                sprint.startDate && sprint.endDate
                  ? `${formatDate(sprint.startDate)} → ${formatDate(sprint.endDate)}`
                  : sprint.startDate
                    ? `from ${formatDate(sprint.startDate)}`
                    : sprint.endDate
                      ? `until ${formatDate(sprint.endDate)}`
                      : "no dates";
              return (
                <li
                  key={sprint.id}
                  className="px-4 py-3"
                  data-testid={`sprint-${sprint.name}`}
                >
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      data-testid={`sprint-toggle-${sprint.name}`}
                      aria-expanded={expanded}
                      aria-controls={`sprint-body-${sprint.id}`}
                      onClick={() => setExpandedId(expanded ? null : sprint.id)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <CaretRightIcon
                        className={`h-3 w-3 shrink-0 text-muted-foreground transition-transform ${
                          expanded ? "rotate-90" : ""
                        }`}
                        aria-hidden
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">
                          {sprint.name}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {sprint.issueCount} issue{sprint.issueCount === 1 ? "" : "s"}
                          {" · "}
                          {dates}
                        </span>
                        <span
                          className="mt-1.5 block h-1 w-24 overflow-hidden rounded-full bg-muted"
                          aria-hidden
                        >
                          <span
                            className="block h-full rounded-full bg-primary transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </span>
                      </span>
                    </button>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium uppercase ${statusStyle(sprint.status)}`}
                      data-testid={`sprint-status-${sprint.name}`}
                    >
                      {sprint.status.replace(/_/g, " ")}
                    </span>
                    {canEdit && (
                      <span className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Edit ${sprint.name}`}
                          title={`Edit ${sprint.name}`}
                          onClick={() => openEdit(sprint)}
                          className="rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        >
                          <PencilSimpleIcon className="h-4 w-4" aria-hidden />
                        </button>
                        <DeleteButton
                          endpoint={`/api/sprints/${sprint.id}`}
                          confirmMessage={`Delete sprint "${sprint.name}"?\n\nIssues stay in the project but lose their sprint assignment. This cannot be undone.`}
                          label={`Delete ${sprint.name}`}
                          className="rounded p-1 text-muted-foreground transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-50"
                        >
                          <TrashIcon className="h-4 w-4" aria-hidden />
                        </DeleteButton>
                      </span>
                    )}
                  </div>

                  {expanded && (
                    <div
                      id={`sprint-body-${sprint.id}`}
                      className="mt-3 border-t pt-3"
                      data-testid={`sprint-body-${sprint.name}`}
                    >
                      {sprint.goal && (
                        <p className="mb-2 text-xs text-muted-foreground">
                          <span className="font-medium text-foreground">Goal:</span>{" "}
                          {sprint.goal}
                        </p>
                      )}
                      {sprint.issues.length === 0 ? (
                        <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                          No tasks in {sprint.name} yet.
                        </p>
                      ) : (
                        <ReleaseIssuesTable
                          issues={sprint.issues}
                          members={members}
                          canEdit={canEdit}
                        />
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}