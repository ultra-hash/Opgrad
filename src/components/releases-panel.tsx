"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Link from "next/link";
import { DeleteButton } from "@/components/delete-button";

const releaseFormSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  description: z.string().max(500),
  releasedAt: z.string(), // date input value (YYYY-MM-DD) or ""
});

type ReleaseFormValues = z.infer<typeof releaseFormSchema>;

export interface ReleaseData {
  id: string;
  name: string;
  description: string | null;
  releasedAt: string | null; // ISO string
  issueCount: number;
}

interface ReleasesPanelProps {
  projectId: string;
  projectKey: string;
  releases: ReleaseData[];
  canEdit: boolean;
}

export function ReleasesPanel({ projectId, projectKey, releases, canEdit }: ReleasesPanelProps) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<ReleaseData | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ReleaseFormValues>({
    resolver: zodResolver(releaseFormSchema),
    defaultValues: { name: "", description: "", releasedAt: "" },
  });

  function startCreate() {
    setEditing(null);
    reset({ name: "", description: "", releasedAt: "" });
    setServerError(null);
    setShowForm(true);
  }

  function startEdit(release: ReleaseData) {
    setEditing(release);
    reset({
      name: release.name,
      description: release.description ?? "",
      releasedAt: release.releasedAt ? release.releasedAt.slice(0, 10) : "",
    });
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
      releasedAt: data.releasedAt
        ? new Date(data.releasedAt).toISOString()
        : null,
    };
    try {
      const res = await fetch(
        editing ? `/api/releases/${editing.id}` : "/api/releases",
        {
          method: editing ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(editing ? payload : payload),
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

  return (
    <div className="space-y-4" data-testid="releases-panel">
      {canEdit && !showForm && (
        <button
          type="button"
          onClick={startCreate}
          className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          + New Release
        </button>
      )}

      {canEdit && showForm && (
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-3 rounded-lg border bg-card p-4"
          data-testid="release-form"
        >
          <h3 className="text-sm font-semibold">
            {editing ? `Edit ${editing.name}` : "New Release"}
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="release-name" className="mb-1 block text-xs font-medium text-muted-foreground">
                Name
              </label>
              <input
                id="release-name"
                placeholder="e.g. v1.2"
                className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
                {...register("name")}
              />
              {errors.name && (
                <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>
              )}
            </div>
            <div>
              <label htmlFor="release-releasedAt" className="mb-1 block text-xs font-medium text-muted-foreground">
                Release date (optional)
              </label>
              <input
                id="release-releasedAt"
                type="date"
                className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
                {...register("releasedAt")}
              />
            </div>
          </div>
          <div>
            <label htmlFor="release-description" className="mb-1 block text-xs font-medium text-muted-foreground">
              Description (optional)
            </label>
            <input
              id="release-description"
              className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
              {...register("description")}
            />
          </div>
          {serverError && (
            <p className="text-sm text-red-600" role="alert">
              {serverError}
            </p>
          )}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {isSubmitting ? "Saving…" : editing ? "Save Changes" : "Create Release"}
            </button>
            <button
              type="button"
              onClick={cancel}
              className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted"
            >
              Cancel
            </button>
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
        <ul className="space-y-2">
          {releases.map((release) => (
            <li
              key={release.id}
              className="flex items-center gap-3 rounded-lg border bg-card p-3"
              data-testid={`release-${release.name}`}
            >
              <Link
                href={`/project/${projectKey}/releases/${release.id}`}
                className="flex-1 min-w-0 hover:[&_span]:text-primary"
              >
                <span className="block truncate text-sm font-medium">{release.name}</span>
                <span className="block text-xs text-muted-foreground">
                  {release.releasedAt
                    ? `Released ${release.releasedAt.slice(0, 10)}`
                    : "Upcoming"}{" "}
                  · {release.issueCount} issue{release.issueCount === 1 ? "" : "s"}
                </span>
              </Link>
              {canEdit && (
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Edit ${release.name}`}
                    title={`Edit ${release.name}`}
                    onClick={() => startEdit(release)}
                    className="rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    ✏️
                  </button>
                  <DeleteButton
                    endpoint={`/api/releases/${release.id}`}
                    confirmMessage={`Delete release "${release.name}"?\n\nThe ${release.issueCount} issue(s) tagged with it will keep existing but lose their release tag. This cannot be undone.`}
                    label={`Delete ${release.name}`}
                    className="rounded p-1 text-muted-foreground transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:hover:bg-red-900/20"
                  >
                    🗑
                  </DeleteButton>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}