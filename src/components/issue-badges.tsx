// ─── Shared issue display components (badges, icons, dots) ───────────────────

import { Bug, BookOpen, Gem, ListTodo, ListTree, type LucideIcon } from "lucide-react";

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

const TYPE_ICONS: Record<string, { icon: LucideIcon; label: string; className: string }> = {
  EPIC: { icon: Gem, label: "Epic", className: "text-purple-500" },
  STORY: { icon: BookOpen, label: "Story", className: "text-sky-500" },
  TASK: { icon: ListTodo, label: "Task", className: "text-muted-foreground" },
  BUG: { icon: Bug, label: "Bug", className: "text-red-500" },
  SUBTASK: { icon: ListTree, label: "Sub-task", className: "text-muted-foreground" },
};

export function TypeIcon({ type }: { type: string }) {
  const { icon: Icon, label, className } = TYPE_ICONS[type] || TYPE_ICONS.TASK;

  return (
    <span
      className="inline-flex items-center gap-1 text-xs text-muted-foreground"
      title={label}
    >
      <Icon className={`h-3.5 w-3.5 shrink-0 ${className}`} aria-hidden />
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