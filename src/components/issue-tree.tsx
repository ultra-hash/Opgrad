"use client";

import { useState } from "react";
import Link from "next/link";
import { CaretDownIcon, CaretRightIcon } from "@phosphor-icons/react/ssr";
import { TypeIcon, PriorityDot, LIST_WIDTHS, LIST_LIMIT, LIST_MIN_WIDTH } from "@/components/issue-badges";
import { AssigneeInlineSelect } from "@/components/assignee-inline-select";
import { StatusSelect } from "@/components/status-select";
import { ShowMoreControl } from "@/components/show-more";
import { SortButton } from "@/components/sortable-header";
import {
  sortTree,
  type SortField,
  type SortState,
} from "@/lib/issue-sort";

export interface IssueTreeNode {
  id: string;
  displayId: string;
  type: string;
  title: string;
  status: string;
  priority: string;
  assigneeId: string | null;
  assigneeName: string | null;
  children: IssueTreeNode[];
}

interface TreeRowProps {
  node: IssueTreeNode;
  depth: number;
  canEdit: boolean;
  /** Valid assignees — members of the project */
  members: { id: string; name: string }[];
  collapsed: Set<string>;
  onToggle: React.Dispatch<React.SetStateAction<Set<string>>>;
}
function TreeRow({ node, depth, canEdit, members, collapsed, onToggle }: TreeRowProps) {
  const isCollapsed = collapsed.has(node.id);
  const hasChildren = node.children.length > 0;

  return (
    <div data-testid={`tree-row-${node.displayId}`} data-depth={depth} className={LIST_MIN_WIDTH}>
      <div className="flex items-stretch">
        {/* Vertical guide lines, one per ancestor level */}
        {Array.from({ length: depth }).map((_, i) => (
          <span key={i} aria-hidden="true" className="w-6 shrink-0 border-l" />
        ))}
        <div className="flex min-w-0 flex-1 items-center gap-3 px-4 py-2.5 text-sm hover:bg-muted/30">
          {hasChildren ? (
            <button
              type="button"
              aria-label={`${isCollapsed ? "Expand" : "Collapse"} ${node.displayId}`}
              onClick={() =>
                onToggle((prev) => {
                  const next = new Set(prev);
                  if (next.has(node.id)) {
                    next.delete(node.id);
                  } else {
                    next.add(node.id);
                  }
                  return next;
                })
              }
              className="w-4 shrink-0 text-muted-foreground transition-colors hover:text-foreground"
            >
              {isCollapsed ? <CaretRightIcon className="h-3.5 w-3.5" aria-hidden /> : <CaretDownIcon className="h-3.5 w-3.5" aria-hidden />}
            </button>
          ) : (
            <span className="w-4 shrink-0" />
          )}
          <span className={`shrink-0 truncate font-mono text-xs text-muted-foreground ${LIST_WIDTHS.id}`}>
            {node.displayId}
          </span>
          <TypeIcon type={node.type} className={`${LIST_WIDTHS.type} shrink-0`} />
          <Link href={`/issue/${node.displayId}`} className="min-w-0 flex-1 truncate hover:text-primary">
            {node.title}
          </Link>
          <span className={`flex shrink-0 items-center gap-1.5 ${LIST_WIDTHS.priority}`}>
            <PriorityDot priority={node.priority} />
            <span className="truncate text-xs text-muted-foreground">{node.priority}</span>
          </span>
          <span className={`inline-flex shrink-0 ${LIST_WIDTHS.assignee}`}>
            <AssigneeInlineSelect
              displayId={node.displayId}
              assigneeId={node.assigneeId}
              assigneeName={node.assigneeName}
              members={members}
              canEdit={canEdit}
              className="w-full text-xs"
            />
          </span>
          <StatusSelect
            displayId={node.displayId}
            status={node.status}
            canEdit={canEdit}
            className={`${LIST_WIDTHS.status} text-xs`}
          />
        </div>
      </div>
      {!isCollapsed &&
        node.children.map((child) => (
          <TreeRow
            key={child.id}
            node={child}
            depth={depth + 1}
            canEdit={canEdit}
            members={members}
            collapsed={collapsed}
            onToggle={onToggle}
          />
        ))}
    </div>
  );
}

interface IssueTreeProps {
  nodes: IssueTreeNode[];
  canEdit: boolean;
  /** Valid assignees — members of the project */
  members: { id: string; name: string }[];
}

export function IssueTree({ nodes, canEdit, members }: IssueTreeProps) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [limit, setLimit] = useState(LIST_LIMIT);
  const [sort, setSort] = useState<SortState | null>(null);

  const sorted = sortTree(nodes, sort);

  const headerCells: { label: string; field: SortField; width: string }[] = [
    { label: "ID", field: "displayId", width: LIST_WIDTHS.id },
    { label: "Type", field: "type", width: LIST_WIDTHS.type },
    { label: "Title", field: "title", width: "flex-1" },
    { label: "Priority", field: "priority", width: LIST_WIDTHS.priority },
    { label: "Assignee", field: "assignee", width: LIST_WIDTHS.assignee },
    { label: "Status", field: "status", width: LIST_WIDTHS.status },
  ];

  return (
    <div className="divide-y overflow-x-auto rounded-xl border" data-testid="issue-tree">
      <div
        className={`sticky top-0 z-10 flex items-center gap-3 bg-muted px-4 py-2 text-xs font-medium text-muted-foreground ${LIST_MIN_WIDTH}`}
      >
        <span className="w-4 shrink-0" aria-hidden />
        {headerCells.map((cell) => (
          <span key={cell.field} className={`flex shrink-0 items-center ${cell.width === "flex-1" ? "min-w-0 flex-1" : cell.width}`}>
            <SortButton
              label={cell.label}
              field={cell.field}
              sort={sort}
              onSort={setSort}
            />
          </span>
        ))}
      </div>
      {sorted.slice(0, limit).map((node) => (
        <TreeRow
          key={node.id}
          node={node}
          depth={0}
          canEdit={canEdit}
          members={members}
          collapsed={collapsed}
          onToggle={setCollapsed}
        />
      ))}
      {sorted.length > limit && (
        <div className="px-4 py-2">
          <ShowMoreControl
            hidden={sorted.length - limit}
            onShowMore={() => setLimit((l) => l + LIST_LIMIT)}
          />
        </div>
      )}
    </div>
  );
}