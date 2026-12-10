import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import prisma from "@/lib/db";
import { formatDate } from "@/lib/utils";
import {
  StatusBadge,
  TypeIcon,
  PriorityLabel,
  LabelPill,
} from "@/components/issue-badges";
import { DeleteButton } from "@/components/delete-button";
import { StatusSelect } from "@/components/status-select";
import { AssigneeSelect } from "@/components/assignee-select";
import { CommentsSection, type CommentNode } from "@/components/comments-section";
import { getCurrentUser } from "@/lib/auth";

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

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <span className="shrink-0 text-xs font-medium text-muted-foreground">{label}</span>
      <span className="text-right text-sm">{children}</span>
    </div>
  );
}

const FIELD_LABELS: Record<string, string> = {
  status: "Status",
  priority: "Priority",
  title: "Title",
  assignee: "Assignee",
  storyPoints: "Story points",
  dueDate: "Due date",
  labels: "Labels",
};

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
          members: {
            include: { user: { select: { id: true, name: true } } },
            orderBy: { userId: "asc" },
          },
        },
      },
      assignee: { select: { name: true, email: true, avatarUrl: true } },
      reporter: { select: { name: true, email: true, avatarUrl: true } },
      parentIssue: { select: { displayId: true, title: true } },
      subtasks: {
        orderBy: { sortOrder: "asc" },
        select: { id: true, displayId: true, title: true, status: true, assignee: { select: { name: true } } },
      },
      sprints: {
        include: { sprint: { select: { name: true, status: true } } },
      },
      comments: {
        include: { user: { select: { name: true, avatarUrl: true } } },
        orderBy: { createdAt: "asc" },
      },
      history: {
        orderBy: { createdAt: "desc" },
        take: 20,
        include: { user: { select: { name: true } } },
      },
    },
  });

  if (!issue) {
    notFound();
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

  const activeSprint = issue.sprints.find(
    (si) => si.sprint.status === "ACTIVE" || si.sprint.status === "PLANNING"
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link href="/" className="hover:text-foreground">Projects</Link>
        <span>/</span>
        <Link href={`/project/${issue.project.key}`} className="hover:text-foreground">
          {issue.project.name}
        </Link>
        <span>/</span>
        <span className="font-mono text-foreground">{issue.displayId}</span>
      </div>

      <div className="mt-4 grid gap-8 lg:grid-cols-[1fr_260px]">
        {/* Main column */}
        <div>
          {/* Title */}
          <div className="mb-2 flex items-center gap-2">
            <TypeIcon type={issue.type} />
            <span className="font-mono text-xs text-muted-foreground">{issue.displayId}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">{issue.title}</h1>

          {/* Parent issue */}
          {issue.parentIssue && (
            <p className="mt-2 text-sm text-muted-foreground">
              Parent:{" "}
              <Link href={`/issue/${issue.parentIssue.displayId}`} className="font-mono hover:text-primary">
                {issue.parentIssue.displayId}
              </Link>{" "}
              — {issue.parentIssue.title}
            </p>
          )}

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
              <div className="whitespace-pre-wrap rounded-lg border bg-card p-4 text-sm leading-relaxed">
                {issue.description}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No description provided.</p>
            )}
          </section>

          {/* Sub-tasks */}
          {issue.subtasks.length > 0 && (
            <section className="mt-6">
              <h2 className="mb-2 text-sm font-semibold text-muted-foreground">
                Sub-tasks ({issue.subtasks.length})
              </h2>
              <ul className="divide-y rounded-lg border">
                {issue.subtasks.map((sub) => (
                  <li key={sub.id} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-muted/30">
                    <span className="font-mono text-xs text-muted-foreground">{sub.displayId}</span>
                    <Link href={`/issue/${sub.displayId}`} className="flex-1 hover:text-primary">
                      {sub.title}
                    </Link>
                    <StatusBadge status={sub.status} />
                    {sub.assignee && (
                      <span className="hidden text-xs text-muted-foreground sm:inline">
                        {sub.assignee.name}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Comments */}
          <CommentsSection
            issueId={issue.id}
            currentUser={currentUser ? { id: currentUser.id, name: currentUser.name } : null}
            comments={rootComments}
          />
        </div>

        {/* Sidebar */}
        <aside className="space-y-4">
          <div className="rounded-lg border bg-card p-4">
            <h3 className="mb-1 text-sm font-semibold">Details</h3>
            <div className="divide-y">
              <DetailRow label="Status">
                <StatusSelect
                  displayId={issue.displayId}
                  status={issue.status}
                  canEdit={!!currentUser}
                />
              </DetailRow>
              <DetailRow label="Priority">
                <PriorityLabel priority={issue.priority} />
              </DetailRow>
              <DetailRow label="Assignee">
                <AssigneeSelect
                  displayId={issue.displayId}
                  assigneeId={issue.assigneeId}
                  members={issue.project.members.map((m) => ({
                    id: m.user.id,
                    name: m.user.name,
                  }))}
                  canEdit={!!currentUser}
                />
              </DetailRow>
              <DetailRow label="Reporter">
                {issue.reporter ? issue.reporter.name : "—"}
              </DetailRow>
              <DetailRow label="Sprint">
                {activeSprint ? (
                  activeSprint.sprint.name
                ) : (
                  <span className="text-muted-foreground">Backlog</span>
                )}
              </DetailRow>
              {issue.storyPoints != null && (
                <DetailRow label="Story Points">
                  {issue.storyPoints}
                </DetailRow>
              )}
              {issue.dueDate && (
                <DetailRow label="Due Date">{formatDate(issue.dueDate)}</DetailRow>
              )}
              <DetailRow label="Project">
                <Link href={`/project/${issue.project.key}`} className="hover:text-primary">
                  {issue.project.icon} {issue.project.key}
                </Link>
              </DetailRow>
              <DetailRow label="Created">{formatDate(issue.createdAt)}</DetailRow>
              <DetailRow label="Updated">{formatDate(issue.updatedAt)}</DetailRow>
            </div>
          </div>

          {/* Activity */}
          {issue.history.length > 0 && (
            <div className="rounded-lg border bg-card p-4">
              <h3 className="mb-2 text-sm font-semibold">Activity</h3>
              <ul className="space-y-2.5">
                {issue.history.map((entry) => (
                  <li key={entry.id} className="text-xs" data-testid="activity-entry">
                    <p>
                      <span className="font-medium">
                        {FIELD_LABELS[entry.field] ?? entry.field}
                      </span>{" "}
                      <span className="text-muted-foreground">
                        {entry.oldValue ?? "—"} → {entry.newValue ?? "—"}
                      </span>
                    </p>
                    <p className="mt-0.5 text-muted-foreground">
                      {entry.user?.name ?? "Someone"} · {formatDate(entry.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Danger zone */}
          <div className="rounded-lg border border-red-200 p-4 dark:border-red-900/40">
            <h3 className="mb-2 text-sm font-semibold text-red-600 dark:text-red-400">
              Danger Zone
            </h3>
            <DeleteButton
              endpoint={`/api/issues/${issue.displayId}`}
              confirmMessage={`Delete issue ${issue.displayId}?\n\nThis permanently deletes the issue and all of its comments and sub-tasks. This cannot be undone.`}
              label="Delete Issue"
              successRedirect={`/project/${issue.project.key}`}
              className="w-full rounded-md border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50 dark:border-red-900/40 dark:text-red-400 dark:hover:bg-red-900/20"
            >
              🗑 Delete Issue
            </DeleteButton>
          </div>
        </aside>
      </div>
    </div>
  );
}