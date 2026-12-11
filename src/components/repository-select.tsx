"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const PROVIDER_LABELS: Record<string, string> = {
  GITHUB: "GitHub",
  FORGEJO: "Forgejo",
};

/** Radix Select cannot use "" as an item value — sentinel for "No repository" */
const NO_REPOSITORY = "__none__";

interface RepositorySelectProps {
  displayId: string;
  repositoryId: string | null;
  /** Repositories linked to the issue's project */
  repositories: {
    id: string;
    name: string;
    url: string;
    provider: string;
  }[];
  /** Signed-in users can tag; anonymous visitors see plain text */
  canEdit: boolean;
  className?: string;
}

export function RepositorySelect({
  displayId,
  repositoryId,
  repositories,
  canEdit,
  className,
}: RepositorySelectProps) {
  const router = useRouter();
  const current = repositories.find((r) => r.id === repositoryId) ?? null;

  if (!canEdit) {
    if (!current) return <span className="text-sm">—</span>;
    return (
      <a
        href={current.url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-sm text-primary hover:underline"
      >
        {current.name}
        <span className="text-muted-foreground">
          {" · "}
          {PROVIDER_LABELS[current.provider] ?? current.provider}
        </span>
      </a>
    );
  }

  async function onValueChange(next: string) {
    try {
      const res = await fetch(`/api/issues/${displayId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repositoryId: next === NO_REPOSITORY ? null : next,
        }),
      });
      if (res.status === 401) {
        toast.error("Your session has expired. Please sign in again.");
        return;
      }
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        toast.error(
          typeof body?.error === "string" && !Array.isArray(body.error)
            ? body.error
            : "Failed to update repository. Please try again."
        );
        return;
      }
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    }
  }

  return (
    <Select value={repositoryId ?? NO_REPOSITORY} onValueChange={onValueChange}>
      <SelectTrigger
        aria-label={`Repository for ${displayId}`}
        size="sm"
        className={className ?? "w-44 text-sm"}
      >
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
  );
}