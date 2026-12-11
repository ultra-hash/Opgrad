import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import prisma from "@/lib/db";
import { formatDate } from "@/lib/utils";
import { StatusBadge, TypeIcon, PriorityDot, AssigneeChip, LIST_WIDTHS } from "@/components/issue-badges";
import { statusLabel } from "@/lib/releases";
import { getCurrentUser } from "@/lib/auth";
import { canViewProject } from "@/lib/projects";

interface PageProps {
  params: Promise<{ key: string; id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const release = await prisma.release.findUnique({ where: { id } });
  return {
    title: release ? `${release.name} — Releases` : "Release Not Found",
  };
}

export default async function ReleaseDetailPage({ params }: PageProps) {
  const { key, id } = await params;

  const release = await prisma.release.findUnique({
    where: { id },
    include: {
      project: { select: { id: true, key: true, name: true } },
      history: {
        orderBy: { createdAt: "desc" },
        include: { user: { select: { id: true, name: true } } },
      },
      issues: {
        include: {
          assignee: { select: { name: true } },
          _count: { select: { comments: true, subtasks: true } },
        },
        orderBy: { displayId: "asc" },
      },
    },
  });

  if (!release || release.project.key !== key) {
    notFound();
  }

  // Releases of private projects are hidden from non-members
  const viewer = await getCurrentUser();
  if (!(await canViewProject(viewer, release.projectId))) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link href="/dashboard" className="hover:text-foreground">Projects</Link>
        <span>/</span>
        <Link href={`/project/${release.project.key}`} className="hover:text-foreground">
          {release.project.name}
        </Link>
        <span>/</span>
        <Link href={`/project/${release.project.key}/releases`} className="hover:text-foreground">
          Releases
        </Link>
        <span>/</span>
        <span className="text-foreground">{release.name}</span>
      </div>

      <div className="mt-4 mb-8">
        <div className="flex items-center gap-3">
          <h1 className="font-serif text-2xl font-medium tracking-[-0.02em] sm:text-3xl">
            {release.name}
          </h1>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-medium ${
              release.status === "RELEASED"
                ? "bg-success-soft text-success"
                : release.status === "IN_PROGRESS"
                  ? "bg-info-soft text-info"
                  : release.status === "CLOSED"
                    ? "bg-muted text-muted-foreground"
                    : "bg-warning-soft text-warning"
            }`}
          >
            {statusLabel(release.status)}
            {release.releasedAt ? ` · ${formatDate(release.releasedAt)}` : ""}
          </span>
        </div>
        {release.description && (
          <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
            {release.description}
          </p>
        )}
        <p className="mt-2 text-sm text-muted-foreground">
          {release.issues.length} issue{release.issues.length === 1 ? "" : "s"} tagged
          with this release
        </p>
      </div>

      {release.issues.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed p-8 text-center text-sm text-muted-foreground">
          No issues tagged with {release.name} yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className={`px-4 py-2.5 text-left font-medium text-muted-foreground ${LIST_WIDTHS.id}`}>ID</th>
                <th className={`px-4 py-2.5 text-left font-medium text-muted-foreground ${LIST_WIDTHS.type}`}>Type</th>
                <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Title</th>
                <th className={`px-4 py-2.5 text-left font-medium text-muted-foreground ${LIST_WIDTHS.priority}`}>Priority</th>
                <th className={`hidden px-4 py-2.5 text-left font-medium text-muted-foreground md:table-cell ${LIST_WIDTHS.assignee}`}>Assignee</th>
                <th className={`px-4 py-2.5 text-left font-medium text-muted-foreground ${LIST_WIDTHS.status}`}>Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {release.issues.map((issue) => (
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
                  <td className={`hidden px-4 py-2.5 md:table-cell ${LIST_WIDTHS.assignee}`}>
                    <AssigneeChip name={issue.assignee?.name ?? null} />
                  </td>
                  <td className={`px-4 py-2.5 ${LIST_WIDTHS.status}`}>
                    <StatusBadge status={issue.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Compliance trail */}
      <div className="mt-8" data-testid="release-history">
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">
          Release History
        </h2>
        {release.history.length === 0 ? (
          <p className="text-xs text-muted-foreground">No recorded changes.</p>
        ) : (
          <ol className="space-y-1.5">
            {release.history.map((entry) => (
              <li
                key={entry.id}
                className="flex items-center gap-2 text-xs text-muted-foreground"
                data-testid="release-history-entry"
              >
                <span aria-hidden="true">•</span>
                <span>
                  <span className="font-medium text-foreground">
                    {entry.user?.name ?? "Deleted user"}
                  </span>{" "}
                  {entry.oldValue
                    ? `moved ${entry.field} from ${entry.oldValue} to ${entry.newValue}`
                    : `set ${entry.field} to ${entry.newValue}`}
                  {" · "}
                  {formatDate(entry.createdAt)}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}