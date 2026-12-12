"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { LinkBreakIcon, StarIcon } from "@phosphor-icons/react/ssr";
import { toast } from "sonner";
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

/** Radix Select cannot use "" as an item value — sentinel for the placeholder */
const LINK_PLACEHOLDER = "__link_placeholder__";

interface RepositoriesPanelProps {
  projectId: string;
  projectKey: string;
  repositories: LinkedRepositoryData[];
  /** Every repository in the app, for the "link existing" picker */
  allRepositories: LinkableRepositoryData[];
  /** Repository pre-selected when creating issues in this project */
  defaultRepositoryId: string | null;
  /** Project lead or site admin */
  canManage: boolean;
}

export function RepositoriesPanel({
  projectId,
  projectKey,
  repositories,
  allRepositories,
  defaultRepositoryId,
  canManage,
}: RepositoriesPanelProps) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [linkTarget, setLinkTarget] = useState(LINK_PLACEHOLDER);
  const [unlinkTarget, setUnlinkTarget] = useState<LinkedRepositoryData | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RepoFormValues>({
    resolver: zodResolver(repoFormSchema),
    defaultValues: { name: "", url: "", provider: "GITHUB", defaultBranch: "main" },
  });

  const provider = watch("provider");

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
      setLinkTarget(LINK_PLACEHOLDER);
      router.refresh();
    } catch {
      setServerError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function unlink(repo: LinkedRepositoryData) {
    setBusy(true);
    try {
      const res = await fetch(`/api/repositories/${repo.id}/links/${projectId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        toast.error(
          typeof body?.error === "string" ? body.error : "Failed to unlink repository"
        );
        return;
      }
      setUnlinkTarget(null);
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleDefault(repo: LinkedRepositoryData) {
    const next = defaultRepositoryId === repo.id ? null : repo.id;
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ defaultRepositoryId: next }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        toast.error(
          typeof body?.error === "string" && !Array.isArray(body.error)
            ? body.error
            : "Failed to update the default repository"
        );
        return;
      }
      toast.success(
        next ? `${repo.name} is now the default repository` : "Default repository cleared"
      );
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    }
  }

  const linkable = allRepositories.filter(
    (r) => !r.linkedProjectKeys.includes(projectKey)
  );

  return (
    <div className="space-y-4" data-testid="repositories-panel">
      {repositories.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {canManage
            ? "No repositories linked yet — add one, or link an existing repository from another project."
            : "No repositories linked yet."}
        </p>
      ) : (
        <ul className="space-y-2">
          {repositories.map((repo) => (
            <li
              key={repo.id}
              className="flex items-center gap-3 rounded-md border p-3"
              data-testid={`repository-${repo.name}`}
            >
              <div className="min-w-0 flex-1">
                <a
                  href={repo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block max-w-full truncate align-bottom text-sm font-medium hover:text-primary"
                >
                  {repo.name}
                </a>
                <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                  {PROVIDER_LABELS[repo.provider]}
                </span>
                {defaultRepositoryId === repo.id && (
                  <span
                    className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary"
                    data-testid={`repository-default-${repo.name}`}
                  >
                    Default
                  </span>
                )}
                {repo.homeProjectKey && repo.homeProjectKey !== projectKey && (
                  <span
                    className="ml-2 rounded-full bg-info-soft px-2 py-0.5 text-[11px] font-medium text-info"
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
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label={
                      defaultRepositoryId === repo.id
                        ? `Clear default repository for ${repo.name}`
                        : `Set ${repo.name} as default repository`
                    }
                    title={
                      defaultRepositoryId === repo.id
                        ? `Clear default repository for ${repo.name}`
                        : `Set ${repo.name} as default repository`
                    }
                    disabled={busy}
                    onClick={() => toggleDefault(repo)}
                    className={
                      defaultRepositoryId === repo.id
                        ? "shrink-0 rounded p-1 text-primary transition-colors hover:bg-muted disabled:opacity-50"
                        : "shrink-0 rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
                    }
                  >
                    <StarIcon
                      className="h-4 w-4"
                      weight={defaultRepositoryId === repo.id ? "fill" : "regular"}
                      aria-hidden
                    />
                  </button>
                  <button
                    type="button"
                    aria-label={`Unlink ${repo.name}`}
                    title={`Unlink ${repo.name}`}
                    disabled={busy}
                    onClick={() => setUnlinkTarget(repo)}
                    className="shrink-0 rounded p-1 text-muted-foreground transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-50"
                  >
                    <LinkBreakIcon className="h-4 w-4" aria-hidden />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {canManage && (
        <div className="space-y-3 border-t pt-4">
          {showForm ? (
            <form
              onSubmit={handleSubmit(onSubmit)}
              className="space-y-3 rounded-md border p-4"
              data-testid="repository-form"
            >
              <h3 className="text-sm font-semibold">New Repository</h3>
              <p className="text-xs text-muted-foreground">
                The repository becomes part of <strong>{projectKey}</strong> and
                can be linked into other projects later.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="repo-name" className="mb-1.5 block">
                    Name
                  </Label>
                  <Input
                    id="repo-name"
                    placeholder="e.g. opgrad-web"
                    aria-invalid={!!errors.name}
                    {...register("name")}
                  />
                  {errors.name && (
                    <p className="mt-1 text-xs text-danger">{errors.name.message}</p>
                  )}
                </div>
                <div>
                  <Label htmlFor="repo-provider" className="mb-1.5 block">
                    Provider
                  </Label>
                  <Select
                    value={provider}
                    onValueChange={(v) => setValue("provider", v as RepoFormValues["provider"])}
                  >
                    <SelectTrigger id="repo-provider" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="GITHUB">GitHub</SelectItem>
                      <SelectItem value="FORGEJO">Forgejo</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label htmlFor="repo-url" className="mb-1.5 block">
                  URL
                </Label>
                <Input
                  id="repo-url"
                  placeholder="https://github.com/org/repo"
                  aria-invalid={!!errors.url}
                  {...register("url")}
                />
                {errors.url && (
                  <p className="mt-1 text-xs text-danger">{errors.url.message}</p>
                )}
              </div>
              <div>
                <Label htmlFor="repo-branch" className="mb-1.5 block">
                  Default branch (optional)
                </Label>
                <Input id="repo-branch" placeholder="main" {...register("defaultBranch")} />
              </div>
              {serverError && (
                <p className="text-sm text-danger" role="alert">
                  {serverError}
                </p>
              )}
              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={isSubmitting}>
                  {isSubmitting ? "Saving…" : "Add Repository"}
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={cancel}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <div
              className="flex flex-wrap items-center gap-2"
              data-testid="repository-controls"
            >
              <Button
                type="button"
                size="sm"
                onClick={() => setShowForm(true)}
              >
                + New Repository
              </Button>
              {linkable.length > 0 && (
                <>
                  <Select value={linkTarget} onValueChange={setLinkTarget}>
                    <SelectTrigger
                      aria-label="Link an existing repository"
                      size="sm"
                      className="w-auto"
                    >
                      <SelectValue>Link an existing repository…</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={LINK_PLACEHOLDER} disabled>
                        Link an existing repository…
                      </SelectItem>
                      {linkable.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.name} · {PROVIDER_LABELS[r.provider]}
                          {r.homeProjectKey ? ` (home: ${r.homeProjectKey})` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={linkTarget === LINK_PLACEHOLDER || busy}
                    onClick={() =>
                      linkTarget !== LINK_PLACEHOLDER && linkExisting(linkTarget)
                    }
                  >
                    Link
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      <AlertDialog
        open={!!unlinkTarget}
        onOpenChange={(open) => !open && setUnlinkTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Unlink repository</AlertDialogTitle>
            <AlertDialogDescription>
              {unlinkTarget
                ? `Unlink ${unlinkTarget.name} from this project? Issues tagged with it will lose the repository tag. The repository itself is not deleted.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              data-testid="confirm-dialog-action"
              onClick={(e) => {
                e.preventDefault();
                if (unlinkTarget) unlink(unlinkTarget);
              }}
            >
              Unlink
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}