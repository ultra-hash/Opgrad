import Link from "next/link";
import Image from "next/image";
import { Folder, Lock, Trash2 } from "lucide-react";
import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { visibleProjectFilter } from "@/lib/projects";
import { formatDate } from "@/lib/utils";
import {
  StatusBadge,
  TypeIcon,
  PriorityDot,
} from "@/components/issue-badges";
import { DeleteButton } from "@/components/delete-button";

// ─── Home Page ───────────────────────────────────────────────────────────────

export default async function Home() {
  // Private projects are only visible to their members and site admins
  const user = await getCurrentUser();
  const visible = visibleProjectFilter(user);

  const projects = await prisma.project.findMany({
    where: visible,
    include: {
      lead: { select: { name: true, avatarUrl: true } },
      members: { select: { userId: true } },
      _count: { select: { issues: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 10,
  });

  const recentIssues = await prisma.issue.findMany({
    where: { project: visible },
    include: {
      project: { select: { key: true, name: true } },
      assignee: { select: { name: true, avatarUrl: true } },
      _count: { select: { subtasks: true, comments: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 10,
  });

  // ─── Project Card ──────────────────────────────────────────────────────────

  function ProjectCard({ project }: { project: (typeof projects)[0] }) {
    return (
      <div className="group relative rounded-xl border bg-card p-5 transition-all hover:border-primary/50 hover:shadow-md">
        {/* Stretched link: keeps whole-card navigation without nesting a button inside <a> */}
        <Link
          href={`/project/${project.key}`}
          className="absolute inset-0"
          aria-label={project.name}
        />

        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3">
            {project.icon ? (
              <span className="text-2xl">{project.icon}</span>
            ) : (
              <Folder className="h-6 w-6 text-muted-foreground" aria-hidden />
            )}
            <div>
              <h3 className="font-semibold text-foreground group-hover:text-primary">
                {project.name}
              </h3>
              <span className="text-xs font-mono text-muted-foreground">
                {project.key}
                {!project.isPublic && (
                  <span
                    className="ml-1.5 inline-flex items-center gap-0.5 font-sans"
                    title="Private project"
                    data-testid="private-badge"
                  >
                    <Lock className="h-3 w-3" aria-hidden />
                    Private
                  </span>
                )}
              </span>
            </div>
          </div>

          <div className="relative z-10 shrink-0">
            <DeleteButton
              endpoint={`/api/projects/${project.id}`}
              confirmMessage={`Delete project "${project.name}" (${project.key}) and all of its ${project._count.issues} issues? This cannot be undone.`}
              label={`Delete ${project.name}`}
              className="rounded p-1 text-muted-foreground opacity-0 transition-all hover:bg-red-50 hover:text-red-600 focus-visible:opacity-100 disabled:opacity-50 group-hover:opacity-100 dark:hover:bg-red-900/20"
            >
              <Trash2 className="h-4 w-4" aria-hidden />
            </DeleteButton>
          </div>
        </div>

        {project.description && (
          <p className="mt-2 text-sm text-muted-foreground line-clamp-2">
            {project.description}
          </p>
        )}

        <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-3">
            <span>{project._count.issues} issues</span>
            <span>•</span>
            <span>{project.members.length} members</span>
          </div>
          {project.lead && (
            <span className="flex items-center gap-1">
              {project.lead.avatarUrl ? (
                // unoptimized: avatar URLs are user-supplied with unknown domains
                <Image
                  src={project.lead.avatarUrl}
                  alt={project.lead.name}
                  width={20}
                  height={20}
                  className="h-5 w-5 rounded-full"
                  unoptimized
                />
              ) : (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-[10px] font-medium text-primary">
                  {project.lead.name[0]}
                </span>
              )}
              {project.lead.name}
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Hero */}
      <div className="mb-10 text-center sm:text-left">
        <h1 className="text-3xl font-bold tracking-[-0.03em] sm:text-4xl">
          Welcome to{" "}
          <span className="bg-gradient-to-r from-blue-400 to-blue-600 bg-clip-text text-transparent">
            Opgrad
          </span>
        </h1>
        <p className="mt-2 text-lg text-muted-foreground">
          Smarter project management, open source, better UX.
        </p>
      </div>

      {/* Projects */}
      <div className="mb-12">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold">Projects</h2>
          {/* Only site admins may create projects */}
          {user?.role === "ADMIN" && (
            <Link
              href="/project/new"
              className="rounded-full bg-primary px-3.5 py-1.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              + New Project
            </Link>
          )}
        </div>

        {projects.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed p-12 text-center">
            <p className="text-lg text-muted-foreground">
              {user?.role === "ADMIN"
                ? "No projects yet. Create your first project to get started!"
                : "No projects yet."}
            </p>
            {user?.role === "ADMIN" && (
              <Link
                href="/project/new"
                className="mt-4 inline-block rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground"
              >
                Create Project
              </Link>
            )}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        )}
      </div>

      {/* Recent Issues */}
      <div>
        <h2 className="mb-4 text-xl font-semibold">Recent Issues</h2>
        {recentIssues.length === 0 ? (
          <p className="text-sm text-muted-foreground">No issues created yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">ID</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Type</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Title</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground hidden sm:table-cell">Project</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground hidden md:table-cell">Priority</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Status</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground hidden lg:table-cell">Assignee</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground hidden lg:table-cell">Updated</th>
                  <th className="px-4 py-3" aria-label="Actions" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {recentIssues.map((issue) => (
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
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell text-muted-foreground">
                      {issue.project.key}
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      <div className="flex items-center gap-1.5">
                        <PriorityDot priority={issue.priority} />
                        <span className="text-xs">{issue.priority}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={issue.status} />
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell">
                      {issue.assignee ? (
                        <span className="text-xs">{issue.assignee.name}</span>
                      ) : (
                        <span className="text-xs text-muted-foreground">Unassigned</span>
                      )}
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
    </div>
  );
}