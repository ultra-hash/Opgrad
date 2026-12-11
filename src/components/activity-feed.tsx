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
 * Issue activity trail. The section is always visible; the most recent
 * entries are shown by default and older ones are revealed in pages via
 * the link-style "Show more" / "Show less" controls.
 */
export function ActivityFeed({ entries }: ActivityFeedProps) {
  const [count, setCount] = useState(PAGE_SIZE);
  const visible = entries.slice(0, count);
  const remaining = entries.length - visible.length;
  const expanded = count > PAGE_SIZE;

  return (
    <div className="rounded-lg border bg-card p-4">
      <h3 className="mb-2 text-sm font-semibold">Activity</h3>
      {entries.length === 0 ? (
        <p className="text-xs text-muted-foreground" data-testid="activity-empty">
          No activity yet — changes to this issue will appear here.
        </p>
      ) : (
        <>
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
          <div className="mt-3 flex items-center gap-3">
            {remaining > 0 && (
              <button
                type="button"
                onClick={() => setCount((c) => c + PAGE_SIZE)}
                data-testid="activity-show-more"
                className="text-xs font-medium text-primary hover:underline"
              >
                Show more ({remaining})
              </button>
            )}
            {expanded && (
              <button
                type="button"
                onClick={() => setCount(PAGE_SIZE)}
                data-testid="activity-show-less"
                className="text-xs font-medium text-primary hover:underline"
              >
                Show less
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}