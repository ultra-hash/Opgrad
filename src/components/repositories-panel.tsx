"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Unlink } from "lucide-react";

const repoFormSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  url: z
    .string()
    .url("Must be a valid URL")
    .refine((u) => u.startsWith("https://"), "URL must start with https://"),
  provider: z.enum(["GITHUB", "FORGEJO"]),
  defaultBranch: z.string().max(100),
});

type RepoFormValues = z.infer<typeof repoFormSchema>;

export interface LinkedRepositoryData {
  id: string;
  name: string;
  url: string;
  provider: "GITHUB" | "FORGEJO";
  defaultBranch: string | null;
  issueCount: number;
  /** e.g. "DEMO" — the key of the project this repo belongs to */
  homeProjectKey: string | null;
}

export interface LinkableRepositoryData {
  id: string;
  name: string;
  provider: "GITHUB" | "FORGEJO";
  url: string;
  /** Keys of every project the repo is already linked to */
  linkedProjectKeys: string[];
  homeProjectKey: string | null;
}

const PROVIDER_LABELS: Record<RepoProvider, string> = {
  GITHUB: "GitHub",
  FORGEJO: "Forgejo",
};
type RepoProvider = "GITHUB" | "FORGEJO";

interface RepositoriesPanelProps {
  projectId: string;
  projectKey: string;
  repositories: LinkedRepositoryData[];
  /** Every repository in the app, for the "link existing" picker */
  allRepositories: LinkableRepositoryData[];
  /** Project lead or site admin */
  canManage: boolean;
}

export function RepositoriesPanel({
  projectId,
  projectKey,
  repositories,
  allRepositories,
  canManage,
}: RepositoriesPanelProps) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [linkTarget, setLinkTarget] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RepoFormValues>({
    resolver: zodResolver(repoFormSchema),
    defaultValues: { name: "", url: "", provider: "GITHUB", defaultBranch: "main" },
  });

  function cancel() {
    setShowForm(false);
    setServerError(null);
  }

  async function onSubmit(data: RepoFormValues) {
    setServerError(null);
    try {
      const res = await fetch("/api/repositories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          name: data.name,
          url: data.url,
          provider: data.provider,
          defaultBranch: data.defaultBranch || undefined,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setServerError(
          typeof body?.error === "string" ? body.error : "Failed to add repository"
        );
        return;
      }
      cancel();
      reset({ name: "", url: "", provider: "GITHUB", defaultBranch: "main" });
      router.refresh();
    } catch {
      setServerError("Network error. Please try again.");
    }
  }

  async function linkExisting(repositoryId: string) {
    setBusy(true);
    setServerError(null);
    try {
      const res = await fetch(`/api/repositories/${repositoryId}/links`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setServerError(
          typeof body?.error === "string" ? body.error : "Failed to link repository"
        );
        return;
      }
      setLinkTarget("");
      router.refresh();
    } catch {
      setServerError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function unlink(repo: LinkedRepositoryData) {
    if (
      !window.confirm(
        `Unlink ${repo.name} from this project?\n\nIssues tagged with it will lose the repository tag. The repository itself is not deleted.`
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/repositories/${repo.id}/links/${projectId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        alert(
          typeof body?.error === "string" ? body.error : "Failed to unlink repository"
        );
        return;
      }
      router.refresh();
    } catch {
      alert("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const linkable = allRepositories.filter(
    (r) => !r.linkedProjectKeys.includes(projectKey)
  );

  return (
    <div className="space-y-4" data-testid="repositories-panel">
      {canManage && !showForm && (
        <button
          type="button"
          onClick={() => setShowForm(true)}
          className="rounded-full bg-primary px-3.5 py-1.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          + New Repository
        </button>
      )}

      {canManage && showForm && (
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-3 rounded-xl border bg-card p-4"
          data-testid="repository-form"
        >
          <h3 className="text-sm font-semibold">New Repository</h3>
          <p className="text-xs text-muted-foreground">
            The repository becomes part of <strong>{projectKey}</strong> and can
            be linked into other projects later.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="repo-name" className="mb-1 block text-xs font-medium text-muted-foreground">
                Name
              </label>
              <input
                id="repo-name"
                placeholder="e.g. opgrad-web"
                className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
                {...register("name")}
              />
              {errors.name && (
                <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>
              )}
            </div>
            <div>
              <label htmlFor="repo-provider" className="mb-1 block text-xs font-medium text-muted-foreground">
                Provider
              </label>
              <select
                id="repo-provider"
                className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
                {...register("provider")}
              >
                <option value="GITHUB">GitHub</option>
                <option value="FORGEJO">Forgejo</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="repo-url" className="mb-1 block text-xs font-medium text-muted-foreground">
              URL
            </label>
            <input
              id="repo-url"
              placeholder="https://github.com/org/repo"
              className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
              {...register("url")}
            />
            {errors.url && (
              <p className="mt-1 text-xs text-red-600">{errors.url.message}</p>
            )}
          </div>
          <div>
            <label htmlFor="repo-branch" className="mb-1 block text-xs font-medium text-muted-foreground">
              Default branch (optional)
            </label>
            <input
              id="repo-branch"
              placeholder="main"
              className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
              {...register("defaultBranch")}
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
              className="rounded-full bg-primary px-3.5 py-1.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {isSubmitting ? "Saving…" : "Add Repository"}
            </button>
            <button
              type="button"
              onClick={cancel}
              className="rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors hover:bg-muted"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {canManage && linkable.length > 0 && (
        <div className="flex items-center gap-2" data-testid="repository-linker">
          <select
            aria-label="Link an existing repository"
            value={linkTarget}
            onChange={(e) => setLinkTarget(e.target.value)}
            className="rounded-md border bg-background px-2 py-1.5 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
          >
            <option value="">Link an existing repository…</option>
            {linkable.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} · {PROVIDER_LABELS[r.provider]}
                {r.homeProjectKey ? ` (home: ${r.homeProjectKey})` : ""}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={!linkTarget || busy}
            onClick={() => linkExisting(linkTarget)}
            className="rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-50"
          >
            Link
          </button>
        </div>
      )}

      {repositories.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No repositories linked yet.{" "}
          {canManage
            ? "Add one below, or link an existing repository from another project."
            : "Repositories will appear here once they are added."}
        </p>
      ) : (
        <ul className="space-y-2">
          {repositories.map((repo) => (
            <li
              key={repo.id}
              className="flex items-center gap-3 rounded-xl border bg-card p-3"
              data-testid={`repository-${repo.name}`}
            >
              <div className="min-w-0 flex-1">
                <a
                  href={repo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium hover:text-primary"
                >
                  {repo.name}
                </a>
                <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                  {PROVIDER_LABELS[repo.provider]}
                </span>
                {repo.homeProjectKey && repo.homeProjectKey !== projectKey && (
                  <span
                    className="ml-2 rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-medium text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                    data-testid={`repository-shared-${repo.name}`}
                  >
                    Shared from {repo.homeProjectKey}
                  </span>
                )}
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {repo.defaultBranch ? `${repo.defaultBranch} · ` : ""}
                  {repo.issueCount} issue{repo.issueCount === 1 ? "" : "s"}
                </p>
              </div>
              {canManage && (
                <button
                  type="button"
                  aria-label={`Unlink ${repo.name}`}
                  title={`Unlink ${repo.name}`}
                  disabled={busy}
                  onClick={() => unlink(repo)}
                  className="shrink-0 rounded p-1 text-muted-foreground transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:hover:bg-red-900/20"
                >
                  <Unlink className="h-4 w-4" aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}