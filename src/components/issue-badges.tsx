// ─── Shared issue display components (badges, icons, dots) ───────────────────
//
// Muted pastel status pills, monochrome type icons (Phosphor, fill weight for
// emphasis), and priority dots. No bright tailwind palette colors.

import type { ComponentType } from "react";
import {
  BookOpenTextIcon,
  BugIcon,
  DiamondIcon,
  ListBulletsIcon,
  TreeStructureIcon,
} from "@phosphor-icons/react/ssr";

/** Minimal structural type for a Phosphor icon component. */
type IconComponent = ComponentType<{
  className?: string;
  weight?: "thin" | "light" | "regular" | "bold" | "fill" | "duotone";
  "aria-hidden"?: boolean | "true" | "false";
}>;

export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    BACKLOG: "border border-border bg-background text-muted-foreground",
    TO_DO: "bg-info-soft text-info",
    IN_PROGRESS: "bg-warning-soft text-warning",
    IN_REVIEW: "bg-danger-soft text-danger",
    DONE: "bg-success-soft text-success",
    CLOSED: "bg-muted text-muted-foreground",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
        styles[status] || "bg-muted text-muted-foreground"
      }`}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

const TYPE_ICONS: Record<
  string,
  { icon: IconComponent; label: string; className: string; weight: "fill" | "regular" }
> = {
  EPIC: {
    icon: DiamondIcon,
    label: "Epic",
    className: "text-foreground",
    weight: "fill",
  },
  STORY: {
    icon: BookOpenTextIcon,
    label: "Story",
    className: "text-info",
    weight: "fill",
  },
  TASK: {
    icon: ListBulletsIcon,
    label: "Task",
    className: "text-muted-foreground",
    weight: "regular",
  },
  BUG: {
    icon: BugIcon,
    label: "Bug",
    className: "text-danger",
    weight: "fill",
  },
  SUBTASK: {
    icon: TreeStructureIcon,
    label: "Sub-task",
    className: "text-muted-foreground",
    weight: "regular",
  },
};

export function TypeIcon({ type }: { type: string }) {
  const { icon: Icon, label, className, weight } =
    TYPE_ICONS[type] || TYPE_ICONS.TASK;

  return (
    <span
      className="inline-flex items-center gap-1 text-xs text-muted-foreground"
      title={label}
    >
      <Icon
        className={`h-3.5 w-3.5 shrink-0 ${className}`}
        weight={weight}
        aria-hidden
      />
      <span className="hidden sm:inline">{label}</span>
    </span>
  );
}

export function PriorityDot({ priority }: { priority: string }) {
  const colors: Record<string, string> = {
    BLOCKER: "bg-danger",
    CRITICAL: "bg-warning",
    HIGH: "bg-info",
    MEDIUM: "bg-muted-foreground",
    LOW: "bg-success",
  };

  return (
    <span
      className={`inline-block h-2.5 w-2.5 rounded-full ${colors[priority] || "bg-border"}`}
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