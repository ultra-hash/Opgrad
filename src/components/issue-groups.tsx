"use client";

import Link from "next/link";
import { useState } from "react";
import { TypeIcon, PriorityDot, AssigneeChip, LIST_WIDTHS, LIST_LIMIT, LIST_SCROLL, LIST_MIN_WIDTH } from "@/components/issue-badges";
import { StatusSelect } from "@/components/status-select";
import { ShowMoreControl } from "@/components/show-more";

export interface GroupedIssue {
  id: string;
  displayId: string;
  type: string;
  title: string;
  status: string;
  priority: string;
  assigneeName: string | null;
}

export interface IssueGroup {
  key: string;
  title: string;
  subtitle?: string | null;
  issues: GroupedIssue[];
}

/**
 * Groups issues into collapsible-looking sections with a header per group
 * (e.g. one section per release or per sprint). Each section renders at most
 * LIST_LIMIT rows by default; inline status selects are client components.
 */
export function IssueGroups({
  groups,
  canEdit,
}: {
  groups: IssueGroup[];
  canEdit: boolean;
}) {
  const [limits, setLimits] = useState<Record<string, number>>({});

  return (
    <div className="space-y-6" data-testid="issue-groups">
      {groups.map((group) => {
        const limit = limits[group.key] ?? LIST_LIMIT;
        const visibleIssues = group.issues.slice(0, limit);
        return (
        <section
          key={group.key}
          data-testid={`issue-group-${group.key}`}
          className="rounded-xl border"
        >
          <header className="flex items-center gap-2 border-b bg-muted/50 px-4 py-2.5">
            <h3 className="text-sm font-semibold">{group.title}</h3>
            {group.subtitle && (
              <span className="text-xs text-muted-foreground">
                {group.subtitle}
              </span>
            )}
            <span className="ml-auto text-xs text-muted-foreground">
              {group.issues.length} issue{group.issues.length === 1 ? "" : "s"}
            </span>
          </header>
          {group.issues.length === 0 ? (
            <p className="px-4 py-3 text-xs text-muted-foreground">
              No issues in this group yet.
            </p>
          ) : (
            <div className={LIST_SCROLL}>
              <table className={`w-full text-sm ${LIST_MIN_WIDTH}`}>
              <tbody className="divide-y">
                {visibleIssues.map((issue) => (
                  <tr key={issue.id} className="hover:bg-muted/30">
                    <td className={`${LIST_WIDTHS.id} px-4 py-2.5 font-mono text-xs text-muted-foreground`}>
                      <Link
                        href={`/issue/${issue.displayId}`}
                        className="hover:text-primary"
                      >
                        {issue.displayId}
                      </Link>
                    </td>
                    <td className={`${LIST_WIDTHS.type} px-2 py-2.5`}>
                      <TypeIcon type={issue.type} />
                    </td>
                    <td className="px-2 py-2.5 font-medium">
                      <Link
                        href={`/issue/${issue.displayId}`}
                        className="hover:text-primary"
                      >
                        {issue.title}
                      </Link>
                    </td>
                    <td className={`${LIST_WIDTHS.priority} px-4 py-2.5`}>
                      <div className="flex items-center gap-1.5">
                        <PriorityDot priority={issue.priority} />
                        <span className="text-xs">{issue.priority}</span>
                      </div>
                    </td>
                    <td className={`${LIST_WIDTHS.assignee} px-4 py-2.5`}>
                      <AssigneeChip name={issue.assigneeName} />
                    </td>
                    <td className={`${LIST_WIDTHS.status} px-4 py-2.5`}>
                      <StatusSelect
                        displayId={issue.displayId}
                        status={issue.status}
                        canEdit={canEdit}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          )}
          {group.issues.length > limit && (
            <div className="border-t px-4 py-2">
              <ShowMoreControl
                hidden={group.issues.length - limit}
                onShowMore={() =>
                  setLimits((prev) => ({ ...prev, [group.key]: limit + LIST_LIMIT }))
                }
              />
            </div>
          )}
        </section>
        );
      })}
    </div>
  );
}