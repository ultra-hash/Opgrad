// ─── Shared issue display components (badges, icons, dots) ───────────────────

export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    BACKLOG: "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300",
    TO_DO: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
    IN_PROGRESS:
      "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300",
    IN_REVIEW: "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300",
    DONE: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
    CLOSED: "bg-gray-200 text-gray-500 dark:bg-gray-700 dark:text-gray-400",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${styles[status] || "bg-gray-100 text-gray-700"}`}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

export function TypeIcon({ type }: { type: string }) {
  const icons: Record<string, { emoji: string; label: string }> = {
    EPIC: { emoji: "🔷", label: "Epic" },
    STORY: { emoji: "📖", label: "Story" },
    TASK: { emoji: "📋", label: "Task" },
    BUG: { emoji: "🐛", label: "Bug" },
    SUBTASK: { emoji: "📌", label: "Sub-task" },
  };

  const { emoji, label } = icons[type] || icons.TASK;

  return (
    <span
      className="inline-flex items-center gap-1 text-xs text-muted-foreground"
      title={label}
    >
      {emoji}
      <span className="hidden sm:inline">{label}</span>
    </span>
  );
}

export function PriorityDot({ priority }: { priority: string }) {
  const colors: Record<string, string> = {
    BLOCKER: "bg-red-600",
    CRITICAL: "bg-orange-500",
    HIGH: "bg-yellow-500",
    MEDIUM: "bg-blue-400",
    LOW: "bg-green-400",
  };

  return (
    <span
      className={`inline-block h-2.5 w-2.5 rounded-full ${colors[priority] || "bg-gray-400"}`}
      title={priority}
    />
  );
}

export function PriorityLabel({ priority }: { priority: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs">
      <PriorityDot priority={priority} />
      {priority}
    </span>
  );
}

export function LabelPill({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center rounded bg-muted px-2 py-0.5 text-xs text-muted-foreground">
      {label}
    </span>
  );
}