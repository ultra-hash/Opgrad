"use client";

import Link from "next/link";
import { useState } from "react";
import { LIST_LIMIT, LIST_MIN_WIDTH, LIST_WIDTHS, PriorityDot, StatusBadge, TypeIcon } from "@/components/issue-badges";
import { AssigneeInlineSelect } from "@/components/assignee-inline-select";
import { ShowMoreControl } from "@/components/show-more";
import { SortButton } from "@/components/sortable-header";
import { sortIssues, type SortField, type SortState } from "@/lib/issue-sort";

export interface ReleaseIssueRow {
  id: string;
  displayId: string;
  title: string;
  type: string;
  status: string;
  priority: string;
  assigneeId: string | null;
  assigneeName: string | null;
}

/** Issue table shared by release and sprint expanded views, capped at LIST_LIMIT rows. */
const TH =
  "sticky top-0 z-10 bg-muted px-4 py-2.5 text-left font-medium text-muted-foreground";

/** Same sort fields as the project list view header. */
const HEADER_CELLS: { label: string; field: SortField; className?: string }[] = [
  { label: "ID", field: "displayId", className: LIST_WIDTHS.id },
  { label: "Type", field: "type", className: LIST_WIDTHS.type },
  { label: "Title", field: "title" },
  { label: "Priority", field: "priority", className: LIST_WIDTHS.priority },
  { label: "Assignee", field: "assignee", className: LIST_WIDTHS.assignee },
  { label: "Status", field: "status", className: LIST_WIDTHS.status },
];

export function ReleaseIssuesTable({
  issues,
  members,
  canEdit,
}: {
  issues: ReleaseIssueRow[];
  /** Valid assignees — members of the release's project */
  members: { id: string; name: string }[];
  /** Signed-in users can update the assignee inline */
  canEdit: boolean;
}) {
  const [limit, setLimit] = useState(LIST_LIMIT);
  const [sort, setSort] = useState<SortState | null>(null);

  const visible = sortIssues(issues, sort).slice(0, limit);

  return (
    <div className="overflow-x-auto rounded-xl border">
      <table className={`w-full text-sm ${LIST_MIN_WIDTH}`}>
        <thead>
          <tr>
            {HEADER_CELLS.map((cell) => (
              <th key={cell.field} className={`${TH} ${cell.className ?? ""}`}>
                <SortButton
                  label={cell.label}
                  field={cell.field}
                  sort={sort}
                  onSort={setSort}
                />
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {visible.map((issue) => (
            <tr key={issue.id} className="hover:bg-muted/30">
              <td className={`px-4 py-2.5 font-mono text-xs text-muted-foreground ${LIST_WIDTHS.id}`}>
                <Link href={`/issue/${issue.displayId}`} className="hover:text-primary">
                  {issue.displayId}
                </Link>
              </td>
              <td className={`px-4 py-2.5 ${LIST_WIDTHS.type}`}>
                <TypeIcon type={issue.type} />
              </td>
              <td className="px-4 py-2.5 font-medium">
                <Link href={`/issue/${issue.displayId}`} className="hover:text-primary">
                  {issue.title}
                </Link>
              </td>
              <td className={`px-4 py-2.5 ${LIST_WIDTHS.priority}`}>
                <div className="flex items-center gap-1.5">
                  <PriorityDot priority={issue.priority} />
                  <span className="truncate text-xs">{issue.priority}</span>
                </div>
              </td>
              <td className={`px-4 py-2.5 ${LIST_WIDTHS.assignee}`}>
                <AssigneeInlineSelect
                  displayId={issue.displayId}
                  assigneeId={issue.assigneeId}
                  assigneeName={issue.assigneeName}
                  members={members}
                  canEdit={canEdit}
                  className="w-full text-xs"
                />
              </td>
              <td className={`px-4 py-2.5 ${LIST_WIDTHS.status}`}>
                <StatusBadge status={issue.status} />
              </td>
            </tr>
          ))}
        </tbody>
        {issues.length > limit && (
          <tfoot>
            <tr>
              <td colSpan={6} className="px-4 py-2">
                <ShowMoreControl
                  hidden={issues.length - limit}
                  onShowMore={() => setLimit((l) => l + LIST_LIMIT)}
                />
              </td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}