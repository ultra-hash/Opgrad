"use client";

import { useRouter } from "next/navigation";

const PROVIDER_LABELS: Record<string, string> = {
  GITHUB: "GitHub",
  FORGEJO: "Forgejo",
};

interface RepositorySelectProps {
  displayId: string;
  repositoryId: string | null;
  /** Repositories linked to the issue's project */
  repositories: { id: string; name: string; url: string; provider: string }[];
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
        <span className="text-muted-foreground"> · {PROVIDER_LABELS[current.provider] ?? current.provider}</span>
      </a>
    );
  }

  async function onChange(next: string) {
    try {
      const res = await fetch(`/api/issues/${displayId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repositoryId: next || null }),
      });
      if (res.status === 401) {
        alert("Your session has expired. Please sign in again.");
        return;
      }
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        alert(
          typeof body?.error === "string" && !Array.isArray(body.error)
            ? body.error
            : "Failed to update repository. Please try again."
        );
        return;
      }
      router.refresh();
    } catch {
      alert("Network error. Please try again.");
    }
  }

  return (
    <select
      aria-label={`Repository for ${displayId}`}
      value={repositoryId ?? ""}
      onChange={(e) => onChange(e.target.value)}
      className={
        className ??
        "w-40 rounded-md border bg-background px-1.5 py-1 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
      }
    >
      <option value="">No repository</option>
      {repositories.map((r) => (
        <option key={r.id} value={r.id}>
          {r.name} · {PROVIDER_LABELS[r.provider] ?? r.provider}
        </option>
      ))}
    </select>
  );
}