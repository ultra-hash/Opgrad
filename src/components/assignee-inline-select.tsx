"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AssigneeChip } from "@/components/issue-badges";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** Radix Select cannot use "" as an item value — sentinel for Unassigned */
const UNASSIGNED = "__unassigned__";

interface AssigneeInlineSelectProps {
  displayId: string;
  /** Current assignee's user id, or null when unassigned */
  assigneeId: string | null;
  /** Current assignee's display name (used when they are not in members) */
  assigneeName: string | null;
  /** Valid assignees — members of the project the issue belongs to */
  members: { id: string; name: string }[];
  /** Signed-in users can update the assignee; anonymous users see a chip */
  canEdit: boolean;
  className?: string;
}

/**
 * Compact assignee select for issue rows in the list, release, and sprint
 * views. Mirrors StatusSelect: signed-in users get an inline select that
 * PUTs the new assignee (the API enforces project membership), while
 * anonymous users see the read-only AssigneeChip.
 */
export function AssigneeInlineSelect({
  displayId,
  assigneeId,
  assigneeName,
  members,
  canEdit,
  className,
}: AssigneeInlineSelectProps) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);

  if (!canEdit) {
    return <AssigneeChip name={assigneeName} />;
  }

  // Keep a current assignee who is no longer a project member in the list
  // so their name still renders; the API rejects re-assigning to them.
  const options =
    assigneeId && !members.some((m) => m.id === assigneeId)
      ? [...members, { id: assigneeId, name: assigneeName ?? "Unknown" }]
      : members;

  async function onValueChange(next: string) {
    if (next === (assigneeId ?? UNASSIGNED)) return;
    setIsPending(true);
    try {
      const res = await fetch(`/api/issues/${displayId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assigneeId: next === UNASSIGNED ? null : next,
        }),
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
        className={className ?? "w-full text-xs"}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={UNASSIGNED} className="text-xs">
          Unassigned
        </SelectItem>
        {options.map((u) => (
          <SelectItem key={u.id} value={u.id} className="text-xs">
            {u.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}