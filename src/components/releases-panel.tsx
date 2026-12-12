"use client";

import { useState } from "react";
import type { ComponentType } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Link from "next/link";
import {
  ArchiveIcon,
  ArrowCounterClockwiseIcon,
  CaretRightIcon,
  PencilSimpleIcon,
  PlayIcon,
  RocketLaunchIcon,
  TrashIcon,
} from "@phosphor-icons/react/ssr";
import { toast } from "sonner";
import { DeleteButton } from "@/components/delete-button";
import { ReleaseIssuesTable, type ReleaseIssueRow } from "@/components/release-issues-table";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

/** Minimal structural type for a Phosphor icon component. */
type ActionIcon = ComponentType<{
  className?: string;
  weight?: "thin" | "light" | "regular" | "bold" | "fill" | "duotone";
  "aria-hidden"?: boolean | "true" | "false";
}>;

const releaseFormSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  description: z.string().max(500),
});

type ReleaseFormValues = z.infer<typeof releaseFormSchema>;

export interface ReleaseData {
  id: string;
  name: string;
  description: string | null;
  status: "PLANNED" | "IN_PROGRESS" | "RELEASED" | "CLOSED";
  releasedAt: string | null; // ISO string
  issueCount: number;
  /** Tagged issues, rendered when the row is expanded */
  issues: ReleaseIssueRow[];
}

const STATUS_STYLES: Record<ReleaseData["status"], string> = {
  PLANNED: "bg-muted text-muted-foreground",
  IN_PROGRESS: "bg-info-soft text-info",
  RELEASED: "bg-success-soft text-success",
  CLOSED: "bg-danger-soft text-danger",
};

const STATUS_LABELS: Record<ReleaseData["status"], string> = {
  PLANNED: "Planned",
  IN_PROGRESS: "In progress",
  RELEASED: "Released",
  CLOSED: "Closed",
};

/** Which lifecycle action a status offers (plus its API target). */
const STATUS_ACTIONS: Record<
  ReleaseData["status"],
  { label: string; icon: ActionIcon; target: ReleaseData["status"]; className: string }[]
> = {
  PLANNED: [
    {
      label: "Start",
      icon: PlayIcon,
      target: "IN_PROGRESS",
      className: "text-info hover:bg-info-soft",
    },
  ],
  IN_PROGRESS: [
    {
      label: "Roll back",
      icon: ArrowCounterClockwiseIcon,
      target: "PLANNED",
      className: "text-muted-foreground hover:bg-muted",
    },
    {
      label: "Cut release",
      icon: RocketLaunchIcon,
      target: "RELEASED",
      className: "text-success hover:bg-success-soft",
    },
  ],
  RELEASED: [
    {
      label: "Close",
      icon: ArchiveIcon,
      target: "CLOSED",
      className: "text-muted-foreground hover:bg-muted",
    },
  ],
  CLOSED: [],
};

interface ReleasesPanelProps {
  projectId: string;
  projectKey: string;
  releases: ReleaseData[];
  canEdit: boolean;
  /** Project lead (or site admin): may transition release lifecycle */
  canManage: boolean;
  /** Valid assignees for the issue tables — members of this project */
  members: { id: string; name: string }[];
}

export function ReleasesPanel({
  projectId,
  projectKey,
  releases,
  canEdit,
  canManage,
  members,
}: ReleasesPanelProps) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<ReleaseData | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  // Inline expansion: which release row shows its task list
  const [expandedId, setExpandedId] = useState<string | null>(null);
  // Lifecycle transitions that need confirmation (cut / close)
  const [confirmTarget, setConfirmTarget] = useState<{
    release: ReleaseData;
    target: ReleaseData["status"];
  } | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ReleaseFormValues>({
    resolver: zodResolver(releaseFormSchema),
    defaultValues: { name: "", description: "" },
  });

  function startCreate() {
    setEditing(null);
    reset({ name: "", description: "" });
    setServerError(null);
    setShowForm(true);
  }

  function startEdit(release: ReleaseData) {
    setEditing(release);
    reset({ name: release.name, description: release.description ?? "" });
    setServerError(null);
    setShowForm(true);
  }

  function cancel() {
    setShowForm(false);
    setEditing(null);
    setServerError(null);
  }

  async function onSubmit(data: ReleaseFormValues) {
    setServerError(null);
    const payload = {
      projectId,
      name: data.name,
      description: data.description || null,
    };
    try {
      const res = await fetch(
        editing ? `/api/releases/${editing.id}` : "/api/releases",
        {
          method: editing ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setServerError(
          typeof body?.error === "string" ? body.error : "Failed to save release"
        );
        return;
      }
      cancel();
      router.refresh();
    } catch {
      setServerError("Network error. Please try again.");
    }
  }

  function requestAction(release: ReleaseData, target: ReleaseData["status"]) {
    // Cut and close are destructive-ish: confirm first
    if (target === "RELEASED" || target === "CLOSED") {
      setConfirmTarget({ release, target });
      return;
    }
    transition(release, target);
  }

  async function transition(release: ReleaseData, target: ReleaseData["status"]) {
    setBusyId(release.id);
    try {
      const res = await fetch(`/api/releases/${release.id}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: target }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        toast.error(
          typeof body?.error === "string" ? body.error : "Failed to change status"
        );
        return;
      }
      setConfirmTarget(null);
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4" data-testid="releases-panel">
      {canEdit && !showForm && (
        <Button
          type="button"
          onClick={startCreate}
          className="w-full justify-start gap-1.5 border-dashed border-border bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          + New Release
        </Button>
      )}

      {canEdit && showForm && (
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-3 rounded-xl border bg-card p-4"
          data-testid="release-form"
        >
          <h3 className="text-sm font-semibold">
            {editing ? `Edit ${editing.name}` : "New Release"}
          </h3>
          <p className="text-xs text-muted-foreground">
            New releases start as <strong>Planned</strong>. Lifecycle changes
            (start, cut, close) are available on each release.
          </p>
          <div>
            <Label htmlFor="release-name" className="mb-1 block text-xs font-medium text-muted-foreground">
              Name
            </Label>
            <Input
              id="release-name"
              placeholder="e.g. v1.2"
              aria-invalid={!!errors.name}
              {...register("name")}
            />
            {errors.name && (
              <p className="mt-1 text-xs text-danger">{errors.name.message}</p>
            )}
          </div>
          <div>
            <Label htmlFor="release-description" className="mb-1 block text-xs font-medium text-muted-foreground">
              Description (optional)
            </Label>
            <Input id="release-description" {...register("description")} />
          </div>
          {serverError && (
            <p className="text-sm text-danger" role="alert">
              {serverError}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={isSubmitting}>
              {isSubmitting ? "Saving…" : editing ? "Save Changes" : "Create Release"}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={cancel}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      {releases.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No releases yet.{" "}
          {canEdit
            ? "Create one before tagging issues with it."
            : "Releases will appear here once they are created."}
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b px-4 py-2.5 text-xs">
            <span className="font-mono text-muted-foreground">releases</span>
            <span className="text-muted-foreground">{releases.length} total</span>
          </div>
          <ul className="divide-y">
            {releases.map((release) => {
              const expanded = expandedId === release.id;
              const done = release.issues.filter(
                (issue) => issue.status === "DONE" || issue.status === "CLOSED"
              ).length;
              const pct =
                release.issueCount === 0
                  ? 0
                  : release.status === "RELEASED"
                    ? 100
                    : Math.round((done / release.issueCount) * 100);
              return (
                <li
                  key={release.id}
                  className="px-4 py-3"
                  data-testid={`release-${release.name}`}
                  data-status={release.status}
                >
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      data-testid={`release-toggle-${release.name}`}
                      aria-expanded={expanded}
                      aria-controls={`release-body-${release.id}`}
                      onClick={() => setExpandedId(expanded ? null : release.id)}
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
                          {release.name}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {release.issueCount} issue{release.issueCount === 1 ? "" : "s"}{" "}
                          ·{" "}
                          {release.releasedAt
                            ? `shipped ${formatDate(release.releasedAt)}`
                            : "not released yet"}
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
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium uppercase ${STATUS_STYLES[release.status]}`}
                      data-testid={`release-status-${release.name}`}
                    >
                      {STATUS_LABELS[release.status]}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      {canManage &&
                        STATUS_ACTIONS[release.status].map((action) => (
                          <button
                            key={action.target}
                            type="button"
                            aria-label={`${action.label} ${release.name}`}
                            title={action.label}
                            disabled={busyId === release.id}
                            onClick={() => requestAction(release, action.target)}
                            className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium transition-colors disabled:opacity-50 ${action.className}`}
                            data-testid={`release-action-${release.name}`}
                          >
                            <action.icon className="h-3.5 w-3.5" aria-hidden />
                            {action.label}
                          </button>
                        ))}
                      {canEdit && release.status === "PLANNED" && (
                        <>
                          <button
                            type="button"
                            aria-label={`Edit ${release.name}`}
                            title={`Edit ${release.name}`}
                            onClick={() => startEdit(release)}
                            className="rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          >
                            <PencilSimpleIcon className="h-4 w-4" aria-hidden />
                          </button>
                          <DeleteButton
                            endpoint={`/api/releases/${release.id}`}
                            confirmMessage={`Delete release "${release.name}"?\n\nThe ${release.issueCount} issue(s) tagged with it will keep existing but lose their release tag. This cannot be undone.`}
                            label={`Delete ${release.name}`}
                            className="rounded p-1 text-muted-foreground transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-50"
                          >
                            <TrashIcon className="h-4 w-4" aria-hidden />
                          </DeleteButton>
                        </>
                      )}
                    </div>
                  </div>

                  {expanded && (
                    <div
                      id={`release-body-${release.id}`}
                      className="mt-3 border-t pt-3"
                      data-testid={`release-body-${release.name}`}
                    >
                      {release.issues.length === 0 ? (
                        <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                          No tasks tagged with {release.name} yet.
                        </p>
                      ) : (
                        <ReleaseIssuesTable
                          issues={release.issues}
                          members={members}
                          canEdit={canEdit}
                        />
                      )}
                      <Link
                        href={`/project/${projectKey}/releases/${release.id}`}
                        className="mt-2 inline-block text-xs text-muted-foreground hover:text-primary"
                      >
                        Open full release page →
                      </Link>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <AlertDialog
        open={!!confirmTarget}
        onOpenChange={(open) => !open && setConfirmTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmTarget?.target === "RELEASED"
                ? "Cut release"
                : "Archive release"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmTarget?.target === "RELEASED" && confirmTarget.release
                ? `Cut ${confirmTarget.release.name}? This stamps the release date and freezes it: no new issues can be tagged, it cannot be edited or deleted. This action is recorded in the release history.`
                : confirmTarget?.release
                  ? `Archive ${confirmTarget.release.name}? It will stay visible but read-only forever.`
                  : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              data-testid="confirm-dialog-action"
              onClick={(e) => {
                e.preventDefault();
                if (confirmTarget) {
                  transition(confirmTarget.release, confirmTarget.target);
                }
              }}
            >
              {confirmTarget?.target === "RELEASED"
                ? "Cut release"
                : "Archive"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}