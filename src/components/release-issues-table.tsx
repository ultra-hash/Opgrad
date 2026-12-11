"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AssigneeChip,
  LIST_LIMIT,
  LIST_MIN_WIDTH,
  LIST_SCROLL,
  LIST_WIDTHS,
  PriorityDot,
  StatusBadge,
  TypeIcon,
} from "@/components/issue-badges";
import { ShowMoreControl } from "@/components/show-more";

export interface ReleaseIssueRow {
  id: string;
  displayId: string;
  title: string;
  type: string;
  status: string;
  priority: string;
  assigneeName: string | null;
}

/** Issue table on a release detail page, capped at LIST_LIMIT rows. */
const TH =
  "sticky top-0 z-10 bg-muted px-4 py-2.5 text-left font-medium text-muted-foreground";

export function ReleaseIssuesTable({ issues }: { issues: ReleaseIssueRow[] }) {
  const [limit, setLimit] = useState(LIST_LIMIT);
  const visible = issues.slice(0, limit);

  return (
    <div className={`${LIST_SCROLL} rounded-xl border`}>
      <table className={`w-full text-sm ${LIST_MIN_WIDTH}`}>
        <thead>
          <tr>
            <th className={`${TH} ${LIST_WIDTHS.id}`}>ID</th>
            <th className={`${TH} ${LIST_WIDTHS.type}`}>Type</th>
            <th className={TH}>Title</th>
            <th className={`${TH} ${LIST_WIDTHS.priority}`}>Priority</th>
            <th className={`${TH} ${LIST_WIDTHS.assignee}`}>Assignee</th>
            <th className={`${TH} ${LIST_WIDTHS.status}`}>Status</th>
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
                <AssigneeChip name={issue.assigneeName} />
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