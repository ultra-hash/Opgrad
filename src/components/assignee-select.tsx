"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface AssigneeSelectProps {
  displayId: string;
  /** Current assignee's user id, or null when unassigned */
  assigneeId: string | null;
  /** Users available as assignees (e.g. project members) */
  members: { id: string; name: string }[];
  /** Signed-in users can update the assignee; anonymous users see text */
  canEdit: boolean;
  className?: string;
}

export function AssigneeSelect({
  displayId,
  assigneeId,
  members,
  canEdit,
  className,
}: AssigneeSelectProps) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);

  const currentName =
    members.find((m) => m.id === assigneeId)?.name ?? null;

  if (!canEdit) {
    return (
      <span className="text-sm">
        {currentName ?? <span className="text-muted-foreground">Unassigned</span>}
      </span>
    );
  }

  async function onChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const next = e.target.value || null;
    setIsPending(true);
    try {
      const res = await fetch(`/api/issues/${displayId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assigneeId: next }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        alert(
          res.status === 401
            ? "Please sign in to update the assignee."
            : body?.error || "Failed to update assignee"
        );
        return;
      }
      router.refresh();
    } catch {
      alert("Network error. Please try again.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <select
      aria-label={`Assignee for ${displayId}`}
      value={assigneeId ?? ""}
      onChange={onChange}
      disabled={isPending}
      className={
        className ??
        "rounded-md border bg-background px-2 py-1 text-xs outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-50"
      }
    >
      <option value="">Unassigned</option>
      {members.map((m) => (
        <option key={m.id} value={m.id}>
          {m.name}
        </option>
      ))}
    </select>
  );
}