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

export default async function IssuePage({ params }: PageProps) {
  const { displayId } = await params;

  const issue = await prisma.issue.findUnique({
    where: { displayId },
    include: {
      project: { select: { id: true, key: true, name: true, icon: true } },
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
    },
  });

  if (!issue) {
    notFound();
  }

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
          <section className="mt-6">
            <h2 className="mb-2 text-sm font-semibold text-muted-foreground">
              Comments ({issue.comments.length})
            </h2>
            {issue.comments.length === 0 ? (
              <p className="text-sm text-muted-foreground">No comments yet.</p>
            ) : (
              <ul className="space-y-4">
                {issue.comments.map((comment) => (
                  <li key={comment.id} className="flex gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
                      {comment.user.name[0]}
                    </span>
                    <div className="flex-1 rounded-lg border bg-card p-3">
                      <div className="mb-1 flex items-center gap-2 text-xs">
                        <span className="font-medium">{comment.user.name}</span>
                        <span className="text-muted-foreground">
                          {formatDate(comment.createdAt)}
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap text-sm">{comment.body}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Sidebar */}
        <aside>
          <div className="rounded-lg border bg-card p-4">
            <h3 className="mb-1 text-sm font-semibold">Details</h3>
            <div className="divide-y">
              <DetailRow label="Status">
                <StatusBadge status={issue.status} />
              </DetailRow>
              <DetailRow label="Priority">
                <PriorityLabel priority={issue.priority} />
              </DetailRow>
              <DetailRow label="Assignee">
                {issue.assignee ? (
                  issue.assignee.name
                ) : (
                  <span className="text-muted-foreground">Unassigned</span>
                )}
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
        </aside>
      </div>
    </div>
  );
}