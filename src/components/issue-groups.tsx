import Link from "next/link";
import { TypeIcon, PriorityDot, AssigneeChip, LIST_WIDTHS } from "@/components/issue-badges";
import { StatusSelect } from "@/components/status-select";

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
 * (e.g. one section per release or per sprint). Server component; inline
 * status selects are client components.
 */
export function IssueGroups({
  groups,
  canEdit,
}: {
  groups: IssueGroup[];
  canEdit: boolean;
}) {
  return (
    <div className="space-y-6" data-testid="issue-groups">
      {groups.map((group) => (
        <section
          key={group.key}
          data-testid={`issue-group-${group.key}`}
          className="overflow-x-auto rounded-xl border"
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
            <table className="w-full text-sm">
              <tbody className="divide-y">
                {group.issues.map((issue) => (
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
                    <td className={`hidden ${LIST_WIDTHS.priority} px-4 py-2.5 sm:table-cell`}>
                      <div className="flex items-center gap-1.5">
                        <PriorityDot priority={issue.priority} />
                        <span className="text-xs">{issue.priority}</span>
                      </div>
                    </td>
                    <td className={`${LIST_WIDTHS.status} px-4 py-2.5`}>
                      <StatusSelect
                        displayId={issue.displayId}
                        status={issue.status}
                        canEdit={canEdit}
                      />
                    </td>
                    <td className={`hidden ${LIST_WIDTHS.assignee} px-4 py-2.5 md:table-cell`}>
                      <AssigneeChip name={issue.assigneeName} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      ))}
    </div>
  );
}