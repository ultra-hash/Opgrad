// ─── Shared sorting for task lists ───────────────────────────────────────────
//
// One comparator family so the list view, grouped tables, and any future
// sortable header order rows identically. Ordinal fields (type, priority,
// status) sort by their semantic order; text fields use a numeric-aware
// collator so DEMO-2 precedes DEMO-10.

export const SORT_FIELDS = [
  "displayId",
  "type",
  "title",
  "priority",
  "assignee",
  "status",
] as const;

export type SortField = (typeof SORT_FIELDS)[number];
export type SortDir = "asc" | "desc";

export interface SortState {
  field: SortField;
  dir: SortDir;
}

export interface SortableIssue {
  displayId: string;
  type: string;
  title: string;
  status: string;
  priority: string;
  assigneeName: string | null;
}

const TYPE_ORDER = ["EPIC", "STORY", "TASK", "BUG", "SUBTASK"];
const PRIORITY_ORDER = ["BLOCKER", "CRITICAL", "HIGH", "MEDIUM", "LOW"];
const STATUS_ORDER = [
  "BACKLOG",
  "TO_DO",
  "IN_PROGRESS",
  "IN_REVIEW",
  "DONE",
  "CLOSED",
  "SHIPPED",
];

const collator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

function rankOf(order: string[], value: string): number {
  const index = order.indexOf(value);
  return index === -1 ? order.length : index;
}

export function compareIssues(
  a: SortableIssue,
  b: SortableIssue,
  field: SortField
): number {
  switch (field) {
    case "displayId":
      return collator.compare(a.displayId, b.displayId);
    case "type":
      return rankOf(TYPE_ORDER, a.type) - rankOf(TYPE_ORDER, b.type);
    case "title":
      return collator.compare(a.title, b.title);
    case "priority":
      return rankOf(PRIORITY_ORDER, a.priority) - rankOf(PRIORITY_ORDER, b.priority);
    case "assignee": {
      if (!a.assigneeName && !b.assigneeName) return 0;
      if (!a.assigneeName) return 1;
      if (!b.assigneeName) return -1;
      return collator.compare(a.assigneeName, b.assigneeName);
    }
    case "status":
      return rankOf(STATUS_ORDER, a.status) - rankOf(STATUS_ORDER, b.status);
  }
}

/** Click cycle: new field starts ascending, same field flips direction. */
export function nextSort(prev: SortState | null, field: SortField): SortState {
  return prev?.field === field && prev.dir === "asc"
    ? { field, dir: "desc" }
    : { field, dir: "asc" };
}

export function sortIssues<T extends SortableIssue>(
  issues: T[],
  sort: SortState | null
): T[] {
  if (!sort) return issues;
  const sign = sort.dir === "asc" ? 1 : -1;
  return [...issues].sort((a, b) => sign * compareIssues(a, b, sort.field));
}

/** Sorts every level of a nested tree, roots first then each child list. */
export function sortTree<T extends SortableIssue & { children: T[] }>(
  nodes: T[],
  sort: SortState | null
): T[] {
  if (!sort) return nodes;
  return sortIssues(nodes, sort).map((node) => ({
    ...node,
    children: sortTree(node.children, sort),
  }));
}