"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AssigneeChip,
  LIST_LIMIT,
  LIST_MIN_WIDTH,
  LIST_WIDTHS,
  StatusBadge,
  TypeIcon,
} from "@/components/issue-badges";
import { ShowMoreControl } from "@/components/show-more";

export interface SubtaskNode {
  id: string;
  displayId: string;
  title: string;
  type: string;
  status: string;
  assigneeName: string | null;
  children: SubtaskNode[];
}

/**
 * Nested sub-task list under an issue. Only the top level is capped at
 * LIST_LIMIT rows; deeper nesting stays fully rendered because each level
 * is bounded by the parent's children.
 */
export function SubtaskTree({ nodes, depth = 0 }: { nodes: SubtaskNode[]; depth?: number }) {
  const [limit, setLimit] = useState(LIST_LIMIT);
  const visible = depth === 0 ? nodes.slice(0, limit) : nodes;

  return (
    <ul className={depth === 0 ? "divide-y overflow-x-auto rounded-xl border" : undefined}>
      {visible.map((node) => (
        <li key={node.id} className={LIST_MIN_WIDTH}>
          <div className="flex items-stretch">
            {/* Vertical guide lines, one per ancestor level */}
            {Array.from({ length: depth }).map((_, i) => (
              <span key={i} aria-hidden="true" className="w-6 shrink-0 border-l" />
            ))}
            <div
              className="flex min-w-0 flex-1 items-center gap-3 px-4 py-2.5 text-sm hover:bg-muted/30"
              data-testid={`subtask-row-${node.displayId}`}
              data-depth={depth}
            >
              <span className={`shrink-0 truncate font-mono text-xs text-muted-foreground ${LIST_WIDTHS.id}`}>
                {node.displayId}
              </span>
              <TypeIcon type={node.type} className={`${LIST_WIDTHS.type} shrink-0`} />
              <Link href={`/issue/${node.displayId}`} className="min-w-0 flex-1 truncate hover:text-primary">
                {node.title}
              </Link>
              <span className={`inline-flex shrink-0 ${LIST_WIDTHS.assignee}`}>
                <AssigneeChip name={node.assigneeName} />
              </span>
              {/* Fixed-width track so the status column lines up across rows
                  regardless of badge label length (LIST_WIDTHS.status). */}
              <span className={`inline-flex shrink-0 items-center ${LIST_WIDTHS.status}`}>
                <StatusBadge status={node.status} />
              </span>
            </div>
          </div>
          {node.children.length > 0 && (
            <SubtaskTree nodes={node.children} depth={depth + 1} />
          )}
        </li>
      ))}
      {depth === 0 && nodes.length > limit && (
        <li className="px-4 py-2">
          <ShowMoreControl
            hidden={nodes.length - limit}
            onShowMore={() => setLimit((l) => l + LIST_LIMIT)}
          />
        </li>
      )}
    </ul>
  );
}