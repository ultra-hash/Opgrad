// ─── Shared issue display components (badges, icons, dots) ───────────────────
//
// Muted pastel status pills, monochrome type icons (Phosphor, fill weight for
// emphasis), and priority dots. No bright tailwind palette colors.
//
// List column widths share one scale (LIST_WIDTHS) so every task list —
// tree, groups, dashboard table — columns line up at the same sizes.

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

/** Shared column widths for task lists (ID / type / priority / assignee). */
export const LIST_WIDTHS = {
  id: "w-24",
  type: "w-24",
  priority: "w-28",
  status: "w-32",
  assignee: "w-40",
} as const;

/** Default number of rows a task list renders before disclosing more. */
export const LIST_LIMIT = 25;

/**
 * Bounded scroll box shared by every task list and card cluster: height is
 * capped per breakpoint (mobile / tablet / desktop) and overflowing content
 * scrolls inside the component instead of stretching the page.
 */
export const LIST_SCROLL = "max-h-[55vh] sm:max-h-[65vh] lg:max-h-[75vh] overflow-auto";

/**
 * Floor width for the fixed column tracks so narrow viewports scroll
 * horizontally to reach every column instead of hiding some of them.
 */
export const LIST_MIN_WIDTH = "min-w-[56rem]";

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}

/**
 * Assignee rendered as a bordered chip with an initials avatar instead of
 * bare text. The chip fills its (fixed-width) column slot so every box in a
 * list has identical width regardless of name length; long names truncate.
 * Unassigned gets a dashed variant to keep the geometry identical.
 */
export function AssigneeChip({ name }: { name: string | null }) {
  return (
    <span
      title={name ?? "Unassigned"}
      className={`inline-flex w-full max-w-full items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-xs ${
        name
          ? "border-border bg-muted/40 text-foreground"
          : "border-dashed border-border bg-transparent text-muted-foreground"
      }`}
    >
      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-muted text-[9px] font-medium text-muted-foreground">
        {name ? initialsOf(name) : "–"}
      </span>
      <span className="truncate">{name ?? "Unassigned"}</span>
    </span>
  );
}

export function TypeIcon({
  type,
  className,
}: {
  type: string;
  className?: string;
}) {
  const { icon: Icon, label, className: iconClass, weight } =
    TYPE_ICONS[type] || TYPE_ICONS.TASK;

  return (
    <span
      className={`inline-flex min-w-0 items-center gap-1 text-xs text-muted-foreground ${className ?? ""}`}
      title={label}
    >
      <Icon
        className={`h-3.5 w-3.5 shrink-0 ${iconClass}`}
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