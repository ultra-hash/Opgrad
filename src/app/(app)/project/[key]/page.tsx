import { notFound } from "next/navigation";
import Link from "next/link";
import { Folder, Globe, Lock, Rocket, Settings, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import prisma from "@/lib/db";
import { formatDate } from "@/lib/utils";
import {
  StatusBadge,
  TypeIcon,
  PriorityDot,
} from "@/components/issue-badges";
import { DeleteButton } from "@/components/delete-button";
import { StatusSelect } from "@/components/status-select";
import { AssigneeSelect } from "@/components/assignee-select";
import { SprintsPanel } from "@/components/sprints-panel";
import { IssueTree, type IssueTreeNode } from "@/components/issue-tree";
import { IssueGroups, type IssueGroup } from "@/components/issue-groups";
import { statusLabel } from "@/lib/releases";
import { getCurrentUser } from "@/lib/auth";
import { canViewProject } from "@/lib/projects";

interface PageProps {
  params: Promise<{ key: string }>;
  searchParams: Promise<{ view?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { key } = await params;
  const project = await prisma.project.findUnique({ where: { key } });
  return {
    title: project ? `${project.name} (${project.key})` : "Project Not Found",
  };
}

export default async function ProjectPage({ params, searchParams }: PageProps) {
  const { key } = await params;
  const { view } = await searchParams;
  const currentUser = await getCurrentUser();

  const project = await prisma.project.findUnique({
    where: { key },
    include: {
      lead: { select: { id: true, name: true, email: true, avatarUrl: true } },
      // The sidebar lists members from the project's default group
      groups: {
        where: { isDefault: true },
        include: {
          members: {
            include: { user: { select: { id: true, name: true, avatarUrl: true } } },
            orderBy: { userId: "asc" },
          },
        },
      },
      sprints: {
        orderBy: { createdAt: "desc" },
        include: { _count: { select: { issues: true } } },
      },
      releases: {
        orderBy: [{ releasedAt: { sort: "desc", nulls: "last" } }, { name: "asc" }],
      },
      _count: { select: { issues: true } },
    },
  });

  if (!project) {
    notFound();
  }

  // Private projects are only visible to their members and site admins
  if (!(await canViewProject(currentUser, project.id))) {
    notFound();
  }

  // Assignees can be any user of the app, not just project members
  const users = await prisma.user.findMany({
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  const issues = await prisma.issue.findMany({
    where: { projectId: project.id },
    include: {
      assignee: { select: { name: true, avatarUrl: true } },
      sprints: {
        select: { sprintId: true, sprint: { select: { id: true, name: true } } },
      },
      _count: { select: { subtasks: true, comments: true } },
    },
    orderBy: { displayId: "asc" },
  });

  // Build the parent → children tree (roots: issues without a parent,
  // including orphans whose parent was deleted)
  const treeNodes = new Map<string, IssueTreeNode>();
  for (const issue of issues) {
    treeNodes.set(issue.id, {
      id: issue.id,
      displayId: issue.displayId,
      type: issue.type,
      title: issue.title,
      status: issue.status,
      priority: issue.priority,
      assigneeName: issue.assignee?.name ?? null,
      children: [],
    });
  }
  const treeRoots: IssueTreeNode[] = [];
  for (const issue of issues) {
    const node = treeNodes.get(issue.id)!;
    const parent = issue.parentIssueId
      ? treeNodes.get(issue.parentIssueId)
      : undefined;
    if (parent) {
      parent.children.push(node);
    } else {
      treeRoots.push(node);
    }
  }

  // Status grouping for summary chips
  const statusOrder = [
    "BACKLOG",
    "TO_DO",
    "IN_PROGRESS",
    "IN_REVIEW",
    "DONE",
    "CLOSED",
  ] as const;
  const issuesByStatus = statusOrder
    .map((status) => ({
      status,
      count: issues.filter((i) => i.status === status).length,
    }))
    .filter((s) => s.count > 0);

  // Grouped views: by release and by sprint
  const toGroupedIssue = (i: (typeof issues)[number]): IssueGroup["issues"][number] => ({
    id: i.id,
    displayId: i.displayId,
    type: i.type,
    title: i.title,
    status: i.status,
    priority: i.priority,
    assigneeName: i.assignee?.name ?? null,
  });

  const releaseGroups: IssueGroup[] = project.releases.map((release) => ({
    key: release.name,
    title: release.name,
    subtitle:
      release.status === "RELEASED" && release.releasedAt
        ? `Released ${formatDate(release.releasedAt)}`
        : statusLabel(release.status),
    issues: issues.filter((i) => i.releaseId === release.id).map(toGroupedIssue),
  }));
  const untaggedIssues = issues.filter((i) => !i.releaseId);
  if (untaggedIssues.length > 0) {
    releaseGroups.push({
      key: "no-release",
      title: "No release",
      issues: untaggedIssues.map(toGroupedIssue),
    });
  }

  const sprintGroups: IssueGroup[] = [...project.sprints]
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .map((sprint) => ({
      key: sprint.id,
      title: sprint.name,
      subtitle: sprint.status,
      issues: issues
        .filter((i) => i.sprints.some((si) => si.sprintId === sprint.id))
        .map(toGroupedIssue),
    }));
  const unassignedIssues = issues.filter((i) => i.sprints.length === 0);
  if (unassignedIssues.length > 0) {
    sprintGroups.push({
      key: "not-in-a-sprint",
      title: "Not in a sprint",
      issues: unassignedIssues.map(toGroupedIssue),
    });
  }

  // Sidebar members come from the project's default group
  const defaultGroupMembers = project.groups[0]?.members ?? [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <Link href="/dashboard" className="text-sm text-muted-foreground hover:text-foreground">
        ← Projects
      </Link>

      {/* Header */}
      <div className="mt-4 mb-8">
        <div className="flex flex-wrap items-center gap-3">
          {project.icon ? (
            <span className="text-4xl">{project.icon}</span>
          ) : (
            <Folder className="h-9 w-9 text-muted-foreground" aria-hidden />
          )}
          <div>
            <h1 className="text-2xl font-bold tracking-[-0.03em] sm:text-3xl">
              {project.name}
            </h1>
            <span className="inline-flex items-center gap-1.5 font-mono text-sm text-muted-foreground">
              {project.key} · {project._count.issues} issues
              <span
                className="inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 font-sans text-xs"
                data-testid="visibility-badge"
                title={
                  project.isPublic
                    ? "Public project — visible to anyone"
                    : "Private project — visible to members only"
                }
              >
                {project.isPublic ? (
                  <Globe className="h-3 w-3" aria-hidden />
                ) : (
                  <Lock className="h-3 w-3" aria-hidden />
                )}
                {project.isPublic ? "Public" : "Private"}
              </span>
            </span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Link
              href={`/project/${project.key}/releases`}
              className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors hover:bg-muted"
            >
              <Rocket className="h-3.5 w-3.5" aria-hidden />
              Releases
            </Link>
            <Link
              href={`/project/${project.key}/settings`}
              className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors hover:bg-muted"
            >
              <Settings className="h-3.5 w-3.5" aria-hidden />
              Settings
            </Link>
            <DeleteButton
              endpoint={`/api/projects/${project.id}`}
              confirmMessage={`Delete project "${project.name}" (${project.key})?\n\nThis permanently deletes the project and all of its ${project._count.issues} issues, sprints, and boards. This cannot be undone.`}
              label="Delete Project"
              successRedirect="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-full border border-red-200 px-3.5 py-1.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50 dark:border-red-900/40 dark:text-red-400 dark:hover:bg-red-900/20"
            >
              <Trash2 className="h-4 w-4" aria-hidden />
              Delete Project
            </DeleteButton>
          </div>
        </div>

        {project.description && (
          <p className="mt-3 max-w-3xl text-sm text-muted-foreground">
            {project.description}
          </p>
        )}

        {/* Status summary */}
        {issuesByStatus.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {issuesByStatus.map(({ status, count }) => (
              <span key={status} className="flex items-center gap-1.5">
                <StatusBadge status={status} />
                <span className="text-xs text-muted-foreground">{count}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_280px]">
        {/* Issues (min-w-0 lets wide tables scroll inside instead of stretching the grid) */}
        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-semibold">Issues</h2>
              {/* View switch */}
              <div className="flex rounded-md border" role="group" aria-label="Issue view">
                {(
                  [
                    { label: "List", view: undefined, href: `/project/${project.key}`, first: true, last: false },
                    { label: "Tree", view: "tree", href: `/project/${project.key}?view=tree`, first: false, last: false },
                    { label: "Release", view: "release", href: `/project/${project.key}?view=release`, first: false, last: false },
                    { label: "Sprints", view: "sprints", href: `/project/${project.key}?view=sprints`, first: false, last: true },
                  ] as { label: string; view?: string; href: string; first: boolean; last: boolean }[]
                ).map((tab) => (
                  <Link
                    key={tab.label}
                    href={tab.href}
                    aria-current={view === tab.view ? "page" : undefined}
                    className={`px-2.5 py-1 text-xs font-medium ${
                      view === tab.view
                        ? "bg-muted text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    } ${tab.first ? "rounded-l-md" : "border-l"} ${tab.last ? "rounded-r-md" : ""}`}
                  >
                    {tab.label}
                  </Link>
                ))}
              </div>
            </div>
            <Link
              href={`/project/${project.key}/new-issue`}
              className="rounded-full bg-primary px-3.5 py-1.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              + New Issue
            </Link>
          </div>
          {issues.length === 0 ? (
            <div className="rounded-xl border-2 border-dashed p-8 text-center text-sm text-muted-foreground">
              No issues in this project yet.{" "}
              <Link
                href={`/project/${project.key}/new-issue`}
                className="font-medium text-primary hover:underline"
              >
                Create the first one
              </Link>
              .
            </div>
          ) : view === "tree" ? (
            <IssueTree nodes={treeRoots} canEdit={!!currentUser} />
          ) : view === "release" ? (
            <IssueGroups groups={releaseGroups} canEdit={!!currentUser} />
          ) : view === "sprints" ? (
            <IssueGroups groups={sprintGroups} canEdit={!!currentUser} />
          ) : (
            <div className="overflow-x-auto rounded-xl border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">ID</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">Type</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">Title</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">Priority</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">Status</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground hidden md:table-cell">Assignee</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground hidden lg:table-cell">Updated</th>
                    <th className="px-4 py-3" aria-label="Actions" />
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {issues.map((issue) => (
                    <tr key={issue.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                        <Link href={`/issue/${issue.displayId}`} className="hover:text-primary">
                          {issue.displayId}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <TypeIcon type={issue.type} />
                      </td>
                      <td className="px-4 py-3 font-medium">
                        <Link href={`/issue/${issue.displayId}`} className="hover:text-primary">
                          {issue.title}
                        </Link>
                        {issue._count.subtasks > 0 && (
                          <span className="ml-2 text-xs text-muted-foreground">
                            +{issue._count.subtasks} sub-tasks
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <PriorityDot priority={issue.priority} />
                          <span className="text-xs">{issue.priority}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusSelect
                          displayId={issue.displayId}
                          status={issue.status}
                          canEdit={!!currentUser}
                        />
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell">
                        <AssigneeSelect
                          displayId={issue.displayId}
                          assigneeId={issue.assigneeId}
                          users={users}
                          canEdit={!!currentUser}
                          className="w-28 rounded-md border bg-background px-1.5 py-1 text-xs outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-50"
                        />
                      </td>
                      <td className="px-4 py-3 hidden lg:table-cell text-xs text-muted-foreground">
                        {formatDate(issue.updatedAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <DeleteButton
                          endpoint={`/api/issues/${issue.displayId}`}
                          confirmMessage={`Delete issue ${issue.displayId}?\n\nThis permanently deletes the issue and all of its comments and sub-tasks. This cannot be undone.`}
                          label={`Delete ${issue.displayId}`}
                          className="rounded p-1 text-muted-foreground transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:hover:bg-red-900/20"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </DeleteButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <aside className="space-y-6">
          {/* Lead */}
          <div className="rounded-xl border bg-card p-4">
            <h3 className="mb-2 text-sm font-semibold text-muted-foreground">Project Lead</h3>
            {project.lead ? (
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
                  {project.lead.name[0]}
                </span>
                <div>
                  <p className="text-sm font-medium">{project.lead.name}</p>
                  <p className="text-xs text-muted-foreground">{project.lead.email}</p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No lead assigned</p>
            )}
          </div>

          {/* Members — sourced from the project's default group */}
          <div className="rounded-xl border bg-card p-4">
            <h3 className="mb-2 text-sm font-semibold text-muted-foreground">
              Members ({defaultGroupMembers.length})
            </h3>
            {project.groups[0] && (
              <p className="mb-2 truncate text-xs text-muted-foreground">
                {project.groups[0].name}
              </p>
            )}
            {defaultGroupMembers.length === 0 ? (
              <p className="text-sm text-muted-foreground">No members</p>
            ) : (
              <ul className="space-y-2">
                {defaultGroupMembers.map((m) => (
                  <li key={m.userId} className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-[10px] font-medium text-primary">
                      {m.user.name[0]}
                    </span>
                    <span className="text-sm">{m.user.name}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Sprints */}
          <SprintsPanel
            projectId={project.id}
            sprints={project.sprints.map((sprint) => ({
              id: sprint.id,
              name: sprint.name,
              status: sprint.status,
              startDate: sprint.startDate ? sprint.startDate.toISOString() : null,
              endDate: sprint.endDate ? sprint.endDate.toISOString() : null,
              goal: sprint.goal,
              issueCount: sprint._count.issues,
            }))}
            canEdit={!!currentUser}
          />
        </aside>
      </div>
    </div>
  );
}