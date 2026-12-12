"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { PriorityLabel } from "@/components/issue-badges";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const PRIORITIES = ["BLOCKER", "CRITICAL", "HIGH", "MEDIUM", "LOW"] as const;

/** Same palette as PriorityDot, but rendered without a title so option
 *  accessible names stay a clean "HIGH" instead of "HIGH HIGH". */
const DOT_CLASSES: Record<string, string> = {
  BLOCKER: "bg-danger",
  CRITICAL: "bg-warning",
  HIGH: "bg-info",
  MEDIUM: "bg-muted-foreground",
  LOW: "bg-success",
};

interface PrioritySelectProps {
  displayId: string;
  priority: string;
  /** Signed-in users can update the priority; anonymous users see text */
  canEdit: boolean;
  className?: string;
}

export function PrioritySelect({
  displayId,
  priority,
  canEdit,
  className,
}: PrioritySelectProps) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);

  if (!canEdit) {
    return <PriorityLabel priority={priority} />;
  }

  async function onValueChange(next: string) {
    if (next === priority) return;
    setIsPending(true);
    try {
      const res = await fetch(`/api/issues/${displayId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ priority: next }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        toast.error(
          res.status === 401
            ? "Please sign in to update the priority."
            : body?.error || "Failed to update priority"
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
    <Select value={priority} onValueChange={onValueChange}>
      <SelectTrigger
        aria-label={`Priority for ${displayId}`}
        disabled={isPending}
        size="sm"
        className={className ?? "w-full text-xs"}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {PRIORITIES.map((p) => (
          <SelectItem key={p} value={p} className="text-xs">
            <span className="flex items-center gap-1.5">
              <span
                className={`inline-block h-2.5 w-2.5 rounded-full ${
                  DOT_CLASSES[p] ?? "bg-border"
                }`}
                aria-hidden
              />
              {p}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}