"use client";

import { useRouter } from "next/navigation";

interface ReleaseSelectProps {
  displayId: string;
  releaseId: string | null;
  /** Releases of the issue's project; shipped/archived ones cannot be tagged */
  releases: { id: string; name: string; taggable: boolean }[];
  /** Signed-in users can tag; anonymous visitors see plain text */
  canEdit: boolean;
  className?: string;
}

export function ReleaseSelect({
  displayId,
  releaseId,
  releases,
  canEdit,
  className,
}: ReleaseSelectProps) {
  const router = useRouter();

  if (!canEdit) {
    const name = releases.find((r) => r.id === releaseId)?.name ?? null;
    return <span className="text-sm">{name ?? "—"}</span>;
  }

  async function onChange(next: string) {
    try {
      const res = await fetch(`/api/issues/${displayId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ releaseId: next || null }),
      });
      if (res.status === 401) {
        alert("Your session has expired. Please sign in again.");
        return;
      }
      if (!res.ok) {
        alert("Failed to update release. Please try again.");
        return;
      }
      router.refresh();
    } catch {
      alert("Network error. Please try again.");
    }
  }

  return (
    <select
      aria-label={`Release for ${displayId}`}
      value={releaseId ?? ""}
      onChange={(e) => onChange(e.target.value)}
      className={
        className ??
        "w-32 rounded-md border bg-background px-1.5 py-1 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
      }
    >
      <option value="">No release</option>
      {releases.map((r) => (
        <option
          key={r.id}
          value={r.id}
          disabled={!r.taggable && r.id !== releaseId}
        >
          {r.name}
          {!r.taggable && r.id !== releaseId ? " (shipped)" : ""}
        </option>
      ))}
    </select>
  );
}