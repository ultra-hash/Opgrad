"use client";

import { useState } from "react";
import { formatDate } from "@/lib/utils";

const FIELD_LABELS: Record<string, string> = {
  status: "Status",
  priority: "Priority",
  title: "Title",
  assignee: "Assignee",
  release: "Release",
  repository: "Repository",
  storyPoints: "Story points",
  dueDate: "Due date",
  labels: "Labels",
};

/** How many entries are shown before the "Show more" button appears */
const PAGE_SIZE = 10;

export interface ActivityEntryData {
  id: string;
  field: string;
  oldValue: string | null;
  newValue: string | null;
  userName: string | null;
  createdAt: string; // ISO
}

interface ActivityFeedProps {
  entries: ActivityEntryData[];
}

/**
 * Issue activity trail. Shows the most recent entries only; older ones are
 * revealed in pages via the "Show more" button.
 */
export function ActivityFeed({ entries }: ActivityFeedProps) {
  const [count, setCount] = useState(PAGE_SIZE);
  const visible = entries.slice(0, count);
  const remaining = entries.length - visible.length;

  if (entries.length === 0) return null;

  return (
    <div className="rounded-lg border bg-card p-4">
      <h3 className="mb-2 text-sm font-semibold">Activity</h3>
      <ul className="space-y-2.5">
        {visible.map((entry) => (
          <li key={entry.id} className="text-xs" data-testid="activity-entry">
            <p>
              <span className="font-medium">
                {FIELD_LABELS[entry.field] ?? entry.field}
              </span>{" "}
              <span className="text-muted-foreground">
                {entry.oldValue ?? "—"} → {entry.newValue ?? "—"}
              </span>
            </p>
            <p className="mt-0.5 text-muted-foreground">
              {entry.userName ?? "Someone"} · {formatDate(new Date(entry.createdAt))}
            </p>
          </li>
        ))}
      </ul>
      {remaining > 0 && (
        <button
          type="button"
          onClick={() => setCount((c) => c + PAGE_SIZE)}
          data-testid="activity-show-more"
          className="mt-3 w-full rounded-md border px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          Show more ({remaining})
        </button>
      )}
    </div>
  );
}