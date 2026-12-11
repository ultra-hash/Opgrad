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

/** Radix Select cannot use "" as an item value — sentinel for "No release" */
const NO_RELEASE = "__none__";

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

  async function onValueChange(next: string) {
    try {
      const res = await fetch(`/api/issues/${displayId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ releaseId: next === NO_RELEASE ? null : next }),
      });
      if (res.status === 401) {
        toast.error("Your session has expired. Please sign in again.");
        return;
      }
      if (!res.ok) {
        toast.error("Failed to update release. Please try again.");
        return;
      }
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    }
  }

  return (
    <Select value={releaseId ?? NO_RELEASE} onValueChange={onValueChange}>
      <SelectTrigger
        aria-label={`Release for ${displayId}`}
        size="sm"
        className={className ?? "w-36 text-sm"}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NO_RELEASE}>No release</SelectItem>
        {releases.map((r) => (
          <SelectItem
            key={r.id}
            value={r.id}
            disabled={!r.taggable && r.id !== releaseId}
          >
            {r.name}
            {!r.taggable && r.id !== releaseId ? " (shipped)" : ""}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}