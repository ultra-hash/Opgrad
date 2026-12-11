"use client";

import { useState } from "react";
import { LIST_SCROLL } from "@/components/issue-badges";
import type { ComponentType } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Link from "next/link";
import {
  ArchiveIcon,
  ArrowCounterClockwiseIcon,
  PencilSimpleIcon,
  PlayIcon,
  RocketLaunchIcon,
  TrashIcon,
} from "@phosphor-icons/react/ssr";
import { toast } from "sonner";
import { DeleteButton } from "@/components/delete-button";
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
}

export function ReleasesPanel({
  projectId,
  projectKey,
  releases,
  canEdit,
  canManage,
}: ReleasesPanelProps) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<ReleaseData | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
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
        <Button type="button" onClick={startCreate}>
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
        <ul className={`space-y-2 ${LIST_SCROLL}`}>
          {releases.map((release) => (
            <li
              key={release.id}
              className="flex items-center gap-3 rounded-xl border bg-card p-3"
              data-testid={`release-${release.name}`}
              data-status={release.status}
            >
              <Link
                href={`/project/${projectKey}/releases/${release.id}`}
                className="flex-1 min-w-0 hover:[&_span]:text-primary"
              >
                <span className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium">{release.name}</span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLES[release.status]}`}
                    data-testid={`release-status-${release.name}`}
                  >
                    {STATUS_LABELS[release.status]}
                  </span>
                </span>
                <span className="block text-xs text-muted-foreground">
                  {release.releasedAt
                    ? `Released ${release.releasedAt.slice(0, 10)}`
                    : "Not released yet"}{" "}
                  · {release.issueCount} issue{release.issueCount === 1 ? "" : "s"}
                </span>
              </Link>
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
            </li>
          ))}
        </ul>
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