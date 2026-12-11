"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { PencilSimpleIcon, TrashIcon } from "@phosphor-icons/react/ssr";
import { toast } from "sonner";
import { DeleteButton } from "@/components/delete-button";
import { LIST_SCROLL } from "@/components/issue-badges";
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

export interface SprintData {
  id: string;
  name: string;
  status: string;
  startDate: string | null;
  endDate: string | null;
  goal: string | null;
  issueCount: number;
}

interface SprintsPanelProps {
  projectId: string;
  sprints: SprintData[];
  /** Signed-in users can create, edit, and delete sprints */
  canEdit: boolean;
}

export function SprintsPanel({ projectId, sprints, canEdit }: SprintsPanelProps) {
  const router = useRouter();
  const [formOpen, setFormOpen] = useState(false);
  // The sprint being edited, or null when creating a new one
  const [editing, setEditing] = useState<SprintData | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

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
    <div className="rounded-xl border bg-card p-4">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-muted-foreground">Sprints</h3>
        {canEdit && !formOpen && (
          <Button
            type="button"
            variant="link"
            size="xs"
            className="h-auto p-0 text-xs"
            onClick={openCreate}
          >
            + New Sprint
          </Button>
        )}
      </div>

      {/* Create / edit form */}
      {canEdit && formOpen && (
        <form
          onSubmit={onSubmit}
          className="mb-4 space-y-2 rounded-md border bg-muted/30 p-3"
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
        <p className="text-sm text-muted-foreground">No sprints yet</p>
      ) : (
        <ul className={`space-y-2 ${LIST_SCROLL}`}>
          {sprints.map((sprint) => (
            <li key={sprint.id} className="text-sm" data-testid={`sprint-${sprint.name}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 flex-1 truncate font-medium">{sprint.name}</span>
                <span className="flex shrink-0 items-center gap-1.5">
                  <span className="whitespace-nowrap text-xs text-muted-foreground">
                    {sprint.issueCount} issues
                  </span>
                  {canEdit && (
                    <>
                      <button
                        type="button"
                        aria-label={`Edit ${sprint.name}`}
                        title={`Edit ${sprint.name}`}
                        onClick={() => openEdit(sprint)}
                        className="rounded p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                      >
                        <PencilSimpleIcon className="h-4 w-4" aria-hidden />
                      </button>
                      <DeleteButton
                        endpoint={`/api/sprints/${sprint.id}`}
                        confirmMessage={`Delete sprint "${sprint.name}"?\n\nIssues stay in the project but lose their sprint assignment. This cannot be undone.`}
                        label={`Delete ${sprint.name}`}
                        className="rounded p-0.5 text-muted-foreground transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-50"
                      >
                        <TrashIcon className="h-4 w-4" aria-hidden />
                      </DeleteButton>
                    </>
                  )}
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                <span>{sprint.status.replace(/_/g, " ").toLowerCase()}</span>
                {sprint.startDate && (
                  <span>
                    {sprint.startDate.slice(0, 10)}
                    {sprint.endDate ? ` → ${sprint.endDate.slice(0, 10)}` : ""}
                  </span>
                )}
              </div>
              {sprint.goal && (
                <p className="mt-0.5 text-xs text-muted-foreground">{sprint.goal}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}