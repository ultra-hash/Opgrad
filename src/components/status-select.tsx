"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { StatusBadge } from "@/components/issue-badges";

const STATUSES = [
  "BACKLOG",
  "TO_DO",
  "IN_PROGRESS",
  "IN_REVIEW",
  "DONE",
  "CLOSED",
] as const;

interface StatusSelectProps {
  displayId: string;
  status: string;
  /** Signed-in users can update the status; anonymous users see a badge */
  canEdit: boolean;
  className?: string;
}

export function StatusSelect({ displayId, status, canEdit, className }: StatusSelectProps) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);

  if (!canEdit) {
    return <StatusBadge status={status} />;
  }

  async function onChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const next = e.target.value;
    if (next === status) return;
    setIsPending(true);
    try {
      const res = await fetch(`/api/issues/${displayId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        alert(
          res.status === 401
            ? "Please sign in to update issue status."
            : body?.error || "Failed to update status"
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
      aria-label={`Status for ${displayId}`}
      value={status}
      onChange={onChange}
      disabled={isPending}
      className={
        className ??
        "rounded-md border bg-background px-2 py-1 text-xs outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-50"
      }
    >
      {STATUSES.map((s) => (
        <option key={s} value={s}>
          {s.replace(/_/g, " ")}
        </option>
      ))}
    </select>
  );
}