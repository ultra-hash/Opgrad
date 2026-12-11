"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import { TypeIcon, PriorityDot } from "@/components/issue-badges";
import { StatusSelect } from "@/components/status-select";

export interface IssueTreeNode {
  id: string;
  displayId: string;
  type: string;
  title: string;
  status: string;
  priority: string;
  assigneeName: string | null;
  children: IssueTreeNode[];
}

interface TreeRowProps {
  node: IssueTreeNode;
  depth: number;
  canEdit: boolean;
  collapsed: Set<string>;
  onToggle: React.Dispatch<React.SetStateAction<Set<string>>>;
}
function TreeRow({ node, depth, canEdit, collapsed, onToggle }: TreeRowProps) {
  const isCollapsed = collapsed.has(node.id);
  const hasChildren = node.children.length > 0;

  return (
    <div data-testid={`tree-row-${node.displayId}`} data-depth={depth}>
      <div className="flex items-stretch">
        {/* Vertical guide lines, one per ancestor level */}
        {Array.from({ length: depth }).map((_, i) => (
          <span key={i} aria-hidden="true" className="w-6 shrink-0 border-l" />
        ))}
        <div className="flex flex-1 items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted/30">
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
              {isCollapsed ? <ChevronRight className="h-3.5 w-3.5" aria-hidden /> : <ChevronDown className="h-3.5 w-3.5" aria-hidden />}
            </button>
          ) : (
            <span className="w-4 shrink-0" />
          )}
          <TypeIcon type={node.type} />
          <Link
            href={`/issue/${node.displayId}`}
            className="shrink-0 font-mono text-xs text-muted-foreground hover:text-primary"
          >
            {node.displayId}
          </Link>
          <Link href={`/issue/${node.displayId}`} className="flex-1 truncate text-sm font-medium hover:text-primary">
            {node.title}
          </Link>
          <span className="hidden shrink-0 items-center gap-1.5 sm:flex">
            <PriorityDot priority={node.priority} />
            <span className="text-xs text-muted-foreground">{node.priority}</span>
          </span>
          <span className="hidden w-28 shrink-0 truncate text-xs text-muted-foreground md:inline">
            {node.assigneeName ?? ""}
          </span>
          <StatusSelect
            displayId={node.displayId}
            status={node.status}
            canEdit={canEdit}
            className="w-32 rounded-md border bg-background px-1.5 py-1 text-xs"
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
}

export function IssueTree({ nodes, canEdit }: IssueTreeProps) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  return (
    <div className="overflow-x-auto rounded-xl border py-2" data-testid="issue-tree">
      {nodes.map((node) => (
        <TreeRow
          key={node.id}
          node={node}
          depth={0}
          canEdit={canEdit}
          collapsed={collapsed}
          onToggle={setCollapsed}
        />
      ))}
    </div>
  );
}