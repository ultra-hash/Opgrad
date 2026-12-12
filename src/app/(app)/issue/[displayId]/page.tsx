import { notFound } from "next/navigation";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import type { Metadata } from "next";
import prisma from "@/lib/db";
import { formatDate } from "@/lib/utils";
import { TypeIcon, LabelPill } from "@/components/issue-badges";
import { SubtaskTree, type SubtaskNode } from "@/components/subtask-tree";
import { IssueOptionsMenu } from "@/components/issue-options-menu";
import { StatusSelect } from "@/components/status-select";
import { PrioritySelect } from "@/components/priority-select";
import { AssigneeSelect } from "@/components/assignee-select";
import { ReleaseSelect } from "@/components/release-select";
import { RepositorySelect } from "@/components/repository-select";
import { CommentsSection, type CommentNode } from "@/components/comments-section";
import { ActivityFeed } from "@/components/activity-feed";
import { getCurrentUser } from "@/lib/auth";
import { canViewProject, canModifyProject, getProjectMemberUsers } from "@/lib/projects";

interface PageProps {
  params: Promise<{ displayId: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { displayId } = await params;
  const issue = await prisma.issue.findUnique({ where: { displayId } });
  return {
    title: issue ? `${issue.displayId} ${issue.title}` : "Issue Not Found",
  };
}

const DONE_STATUSES = new Set(["DONE", "CLOSED"]);

const SPRINT_CHIP_STYLES: Record<string, string> = {
  PLANNING: "bg-muted text-muted-foreground",
  ACTIVE: "bg-info-soft text-info",
  COMPLETED: "bg-success-soft text-success",
  CANCELLED: "bg-danger-soft text-danger",
};

/**
 * One property of the issue: small uppercase label above a full-width
 * control. Stacked (rather than side-by-side) so selects and chips have
 * room to breathe in the narrow sidebar.
 */
function PropertyRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="py-2">
      <span className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <div className="text-sm">{children}</div>
    </div>
  );
}

function MiniProgressBar({ pct }: { pct: number }) {
  return (
    <span className="block h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
      <span
        className="block h-full rounded-full bg-primary transition-all"
        style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
      />
    </span>
  );
}

/** Count all descendants of a sub-task node (any depth). */
function countDescendants(node: SubtaskNode): { total: number; done: number } {
  let total = 0;
  let done = 0;
  for (const child of node.children) {
    total += 1;
    if (DONE_STATUSES.has(child.status)) done += 1;
    const sub = countDescendants(child);
    total += sub.total;
    done += sub.done;
  }
  return { total, done };
}

/** True when the due date has passed (kept out of render for React purity). */
function isPastDue(dueDate: Date): boolean {
  return dueDate.getTime() < Date.now();
}

export default async function IssuePage({ params }: PageProps) {
  const { displayId } = await params;

  const issue = await prisma.issue.findUnique({
    where: { displayId },
    include: {
      project: {
        select: {
          id: true,
          key: true,
          name: true,
          icon: true,
        },
      },
      assignee: { select: { name: true, email: true, avatarUrl: true } },
      reporter: { select: { name: true, email: true, avatarUrl: true } },
      parentIssue: { select: { displayId: true, parentIssueId: true } },
      sprints: {
        include: { sprint: { select: { id: true, name: true, status: true } } },
      },
      comments: {
        include: { user: { select: { name: true, avatarUrl: true } } },
        orderBy: { createdAt: "asc" },
      },
      history: {
        orderBy: { createdAt: "desc" },
        take: 50,
        include: { user: { select: { name: true } } },
      },
    },
  });

  if (!issue) {
    notFound();
  }

  // Issues of private projects are hidden from non-members
  const viewer = await getCurrentUser();
  if (!(await canViewProject(viewer, issue.projectId))) {
    notFound();
  }

  // Breadcrumb ancestor chain (topmost first), walked up the parent links
  const ancestors: { displayId: string }[] = [];
  let cursor = issue.parentIssue;
  for (let depth = 0; cursor && depth < 10; depth++) {
    ancestors.unshift({ displayId: cursor.displayId });
    if (!cursor.parentIssueId) break;
    cursor = await prisma.issue.findUnique({
      where: { id: cursor.parentIssueId },
      select: { displayId: true, parentIssueId: true },
    });
  }

  // Full project issue list for the nested sub-task tree (any depth)
  const projectIssues = await prisma.issue.findMany({
    where: { projectId: issue.project.id },
    select: {
      id: true,
      displayId: true,
      title: true,
      type: true,
      status: true,
      parentIssueId: true,
      assignee: { select: { name: true } },
    },
    orderBy: { displayId: "asc" },
  });
  const subtaskNodes = new Map<string, SubtaskNode>();
  for (const row of projectIssues) {
    subtaskNodes.set(row.id, {
      id: row.id,
      displayId: row.displayId,
      title: row.title,
      type: row.type,
      status: row.status,
      assigneeName: row.assignee?.name ?? null,
      children: [],
    });
  }
  for (const row of projectIssues) {
    const node = subtaskNodes.get(row.id)!;
    const parent = row.parentIssueId
      ? subtaskNodes.get(row.parentIssueId)
      : undefined;
    parent?.children.push(node);
  }

  // Build the reply tree (top-level comments with nested replies)
  const nodes = new Map<string, CommentNode>();
  for (const c of issue.comments) {
    nodes.set(c.id, {
      id: c.id,
      body: c.body,
      createdAt: c.createdAt.toISOString(),
      user: { name: c.user.name },
      replies: [],
    });
  }
  const rootComments: CommentNode[] = [];
  for (const c of issue.comments) {
    const node = nodes.get(c.id)!;
    const parent = c.parentCommentId ? nodes.get(c.parentCommentId) : undefined;
    if (parent) {
      parent.replies.push(node);
    } else {
      rootComments.push(node);
    }
  }

  // Comment author identity comes from the session
  const currentUser = await getCurrentUser();
  // Members (and admins) may modify issues and comments; public and
  // organization viewers are read-only
  const canModify = await canModifyProject(currentUser, issue.project.id);

  // Assignees can only be members of this project (default-group members
  // plus the lead). The current assignee is included even when they are no
  // longer a member, so the select can still show their name.
  const memberUsers = await getProjectMemberUsers(issue.project.id);
  if (
    issue.assigneeId &&
    !memberUsers.some((u) => u.id === issue.assigneeId)
  ) {
    const currentAssignee = await prisma.user.findUnique({
      where: { id: issue.assigneeId },
      select: { id: true, name: true },
    });
    if (currentAssignee) memberUsers.push(currentAssignee);
  }

  // Releases of this project, for the release tag dropdown
  const projectReleases = await prisma.release.findMany({
    where: { projectId: issue.project.id },
    select: { id: true, name: true, status: true },
    orderBy: { name: "asc" },
  });
  const releaseOptions = projectReleases.map((r) => ({
    id: r.id,
    name: r.name,
    taggable: r.status === "PLANNED" || r.status === "IN_PROGRESS",
  }));

  // Repositories linked to this project, for the repo tag dropdown
  const projectRepositories = await prisma.repository.findMany({
    where: { links: { some: { projectId: issue.project.id } } },
    select: { id: true, name: true, url: true, provider: true },
    orderBy: { name: "asc" },
  });

  // Sub-task progress across the whole (nested) subtree
  const selfNode = subtaskNodes.get(issue.id);
  const subtaskStats = selfNode ? countDescendants(selfNode) : null;

  const isOverdue =
    issue.dueDate != null &&
    !DONE_STATUSES.has(issue.status) &&
    isPastDue(issue.dueDate);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8" data-testid="issue-page">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link href="/dashboard" className="hover:text-foreground">Projects</Link>
        <span>/</span>
        <Link href={`/project/${issue.project.key}`} className="hover:text-foreground">
          {issue.project.name}
        </Link>
        {ancestors.map((ancestor) => (
          <Fragment key={ancestor.displayId}>
            <span>/</span>
            <Link
              href={`/issue/${ancestor.displayId}`}
              className="font-mono hover:text-foreground"
            >
              {ancestor.displayId}
            </Link>
          </Fragment>
        ))}
        <span>/</span>
        <span className="font-mono text-foreground">{issue.displayId}</span>
      </div>

      <div className="mt-4 grid gap-8 lg:grid-cols-[1fr_280px]">
        {/* Main column — min-w-0 lets the grid track shrink below the
            sub-task list's intrinsic min-width so it scrolls internally
            instead of blowing out the page on narrow viewports. */}
        <div className="min-w-0">
          {/* Title */}
          <div className="mb-2 flex items-center gap-2">
            <TypeIcon type={issue.type} />
            <span className="font-mono text-xs text-muted-foreground">{issue.displayId}</span>
          </div>
          <h1 className="font-serif text-2xl font-medium tracking-[-0.02em]">{issue.title}</h1>

          {/* Meta row */}
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {issue.reporter && (
              <span>
                Reported by{" "}
                <span className="font-medium text-foreground">
                  {issue.reporter.name}
                </span>
              </span>
            )}
            <span>Created {formatDate(issue.createdAt)}</span>
            <span>Updated {formatDate(issue.updatedAt)}</span>
            {issue.dueDate && (
              <span className={isOverdue ? "font-medium text-danger" : undefined}>
                {isOverdue ? "Overdue — " : "Due "}
                {formatDate(issue.dueDate)}
              </span>
            )}
          </div>

          {/* Labels */}
          {issue.labels.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {issue.labels.map((label) => (
                <LabelPill key={label} label={label} />
              ))}
            </div>
          )}

          {/* Description */}
          <section className="mt-6">
            <h2 className="mb-2 text-sm font-semibold text-muted-foreground">Description</h2>
            {issue.description ? (
              <div className="whitespace-pre-wrap rounded-xl border bg-card p-4 text-sm leading-relaxed">
                {issue.description}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No description provided.</p>
            )}
          </section>

          {/* Sub-tasks (nested tree) with progress */}
          {subtaskStats && subtaskStats.total > 0 ? (
            <section className="mt-6" data-testid="subtasks-section">
              <div className="mb-2 flex items-center justify-between gap-4">
                <h2 className="text-sm font-semibold text-muted-foreground">
                  Sub-tasks ({selfNode!.children.length})
                </h2>
                <span className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="w-40">
                    <MiniProgressBar
                      pct={Math.round((subtaskStats.done / subtaskStats.total) * 100)}
                    />
                  </span>
                  <span className="tabular-nums" data-testid="subtask-progress">
                    {subtaskStats.done} of {subtaskStats.total} done
                  </span>
                </span>
              </div>
              <SubtaskTree nodes={selfNode!.children} />
            </section>
          ) : null}

          {/* Comments */}
          <CommentsSection
            issueId={issue.id}
            currentUser={currentUser ? { id: currentUser.id, name: currentUser.name } : null}
            canComment={canModify}
            comments={rootComments}
          />
        </div>

        {/* Sidebar */}
        <aside className="space-y-4">
          <div className="rounded-xl border bg-card p-4">
            <div className="mb-1 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Details</h3>
              {canModify && (
                <IssueOptionsMenu
                  displayId={issue.displayId}
                  projectKey={issue.project.key}
                  initial={{
                    title: issue.title,
                    description: issue.description ?? "",
                    labels: issue.labels,
                    storyPoints: issue.storyPoints,
                    dueDate: issue.dueDate?.toISOString() ?? null,
                  }}
                />
              )}
            </div>
            <div className="divide-y">
              <PropertyRow label="Status">
                <StatusSelect
                  displayId={issue.displayId}
                  status={issue.status}
                  canEdit={canModify}
                  className="w-full text-xs"
                />
              </PropertyRow>
              <PropertyRow label="Priority">
                <PrioritySelect
                  displayId={issue.displayId}
                  priority={issue.priority}
                  canEdit={canModify}
                />
              </PropertyRow>
              <PropertyRow label="Assignee">
                <AssigneeSelect
                  displayId={issue.displayId}
                  assigneeId={issue.assigneeId}
                  users={memberUsers}
                  canEdit={canModify}
                  className="w-full text-xs"
                />
              </PropertyRow>
              <PropertyRow label="Reporter">
                {issue.reporter ? issue.reporter.name : "—"}
              </PropertyRow>
              <PropertyRow label="Release">
                <ReleaseSelect
                  displayId={issue.displayId}
                  releaseId={issue.releaseId}
                  releases={releaseOptions}
                  canEdit={canModify}
                  className="w-full text-sm"
                />
              </PropertyRow>
              <PropertyRow label="Repository">
                <RepositorySelect
                  displayId={issue.displayId}
                  repositoryId={issue.repositoryId}
                  repositories={projectRepositories}
                  canEdit={canModify}
                  className="w-full text-sm"
                />
              </PropertyRow>
              <PropertyRow label="Sprint">
                {issue.sprints.length > 0 ? (
                  <span className="flex flex-wrap gap-1.5">
                    {issue.sprints.map((si) => (
                      <Link
                        key={si.sprint.id}
                        href={`/project/${issue.project.key}?view=sprints`}
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                          SPRINT_CHIP_STYLES[si.sprint.status] ??
                          "bg-muted text-muted-foreground"
                        }`}
                      >
                        {si.sprint.name}
                      </Link>
                    ))}
                  </span>
                ) : (
                  <span className="text-muted-foreground">Backlog</span>
                )}
              </PropertyRow>
              {issue.storyPoints != null && (
                <PropertyRow label="Story Points">{issue.storyPoints}</PropertyRow>
              )}
              {issue.dueDate && (
                <PropertyRow label="Due Date">
                  <span className={isOverdue ? "font-medium text-danger" : undefined}>
                    {formatDate(issue.dueDate)}
                  </span>
                </PropertyRow>
              )}
            </div>
          </div>

          {/* Activity */}
          <ActivityFeed
            entries={issue.history.map((entry) => ({
              id: entry.id,
              field: entry.field,
              oldValue: entry.oldValue,
              newValue: entry.newValue,
              userName: entry.user?.name ?? null,
              createdAt: entry.createdAt.toISOString(),
            }))}
          />

        </aside>
      </div>
    </div>
  );
}