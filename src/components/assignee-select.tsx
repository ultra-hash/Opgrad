"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** Radix Select cannot use "" as an item value — sentinel for Unassigned */
const UNASSIGNED = "__unassigned__";

interface AssigneeSelectProps {
  displayId: string;
  /** Current assignee's user id, or null when unassigned */
  assigneeId: string | null;
  /** Users available as assignees (members of the issue's project) */
  users: { id: string; name: string }[];
  /** Signed-in users can update the assignee; anonymous users see text */
  canEdit: boolean;
  className?: string;
}

export function AssigneeSelect({
  displayId,
  assigneeId,
  users,
  canEdit,
  className,
}: AssigneeSelectProps) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);

  const currentName = users.find((u) => u.id === assigneeId)?.name ?? null;

  if (!canEdit) {
    return (
      <span className="text-sm">
        {currentName ?? (
          <span className="text-muted-foreground">Unassigned</span>
        )}
      </span>
    );
  }

  async function onValueChange(next: string) {
    const assignee = next === UNASSIGNED ? null : next;
    setIsPending(true);
    try {
      const res = await fetch(`/api/issues/${displayId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assigneeId: assignee }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        toast.error(
          res.status === 401
            ? "Please sign in to update the assignee."
            : body?.error || "Failed to update assignee"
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
    <Select value={assigneeId ?? UNASSIGNED} onValueChange={onValueChange}>
      <SelectTrigger
        aria-label={`Assignee for ${displayId}`}
        disabled={isPending}
        size="sm"
        className={className ?? "w-36 text-xs"}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={UNASSIGNED} className="text-xs">
          Unassigned
        </SelectItem>
        {users.map((u) => (
          <SelectItem key={u.id} value={u.id} className="text-xs">
            {u.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}