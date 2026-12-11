"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { StatusBadge } from "@/components/issue-badges";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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

export function StatusSelect({
  displayId,
  status,
  canEdit,
  className,
}: StatusSelectProps) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);

  if (!canEdit) {
    return <StatusBadge status={status} />;
  }

  async function onValueChange(next: string) {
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
        toast.error(
          res.status === 401
            ? "Please sign in to update issue status."
            : body?.error || "Failed to update status"
        );
        return;
      }
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <Select value={status} onValueChange={onValueChange}>
      <SelectTrigger
        aria-label={`Status for ${displayId}`}
        disabled={isPending}
        size="sm"
        className={className ?? "w-32 text-xs"}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {STATUSES.map((s) => (
          <SelectItem key={s} value={s} className="text-xs">
            {s.replace(/_/g, " ")}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}