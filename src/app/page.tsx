import prisma from "@/lib/db";
import { formatDate } from "@/lib/utils";

// ─── Reusable Issue Status Badge ─────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    BACKLOG: "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300",
    TO_DO: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
    IN_PROGRESS:
      "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300",
    IN_REVIEW:
      "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300",
    DONE: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
    CLOSED: "bg-gray-200 text-gray-500 dark:bg-gray-600 dark:text-gray-400",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${styles[status] || "bg-gray-100 text-gray-700"}`}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

// ─── Reusable Issue Type Icon ────────────────────────────────────────────────

function TypeIcon({ type }: { type: string }) {
  const icons: Record<string, { emoji: string; label: string }> = {
    EPIC: { emoji: "🔷", label: "Epic" },
    STORY: { emoji: "📖", label: "Story" },
    TASK: { emoji: "📋", label: "Task" },
    BUG: { emoji: "🐛", label: "Bug" },
    SUBTASK: { emoji: "📌", label: "Sub-task" },
  };

  const { emoji, label } = icons[type] || icons.TASK;

  return (
    <span
      className="inline-flex items-center gap-1 text-xs text-muted-foreground"
      title={label}
    >
      {emoji}
      <span className="hidden sm:inline">{label}</span>
    </span>
  );
}

// ─── Priority Dot ────────────────────────────────────────────────────────────

function PriorityDot({ priority }: { priority: string }) {
  const colors: Record<string, string> = {
    BLOCKER: "bg-red-600",
    CRITICAL: "bg-orange-500",
    HIGH: "bg-yellow-500",
    MEDIUM: "bg-blue-400",
    LOW: "bg-green-400",
  };

  return <span className={`inline-block h-2.5 w-2.5 rounded-full ${colors[priority] || "bg-gray-400"}`} title={priority} />;
}

// ─── Home Page ───────────────────────────────────────────────────────────────

export default async function Home() {
  const projects = await prisma.project.findMany({
    include: {
      lead: { select: { name: true, avatarUrl: true } },
      members: { select: { userId: true } },
      _count: { select: { issues: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 10,
  });

  const recentIssues = await prisma.issue.findMany({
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
      <a
        href={`/project/${project.key}`}
        className="group block rounded-lg border bg-card p-5 transition-all hover:border-primary/50 hover:shadow-md"
      >
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl">{project.icon || "📁"}</span>
            <div>
              <h3 className="font-semibold text-foreground group-hover:text-primary">
                {project.name}
              </h3>
              <span className="text-xs font-mono text-muted-foreground">
                {project.key}
              </span>
            </div>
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
                <img
                  src={project.lead.avatarUrl}
                  alt={project.lead.name}
                  className="h-5 w-5 rounded-full"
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
      </a>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Hero */}
      <div className="mb-10 text-center sm:text-left">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Welcome to{" "}
          <span className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
            OpenJira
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
          <a
            href="/project/new"
            className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            + New Project
          </a>
        </div>

        {projects.length === 0 ? (
          <div className="rounded-lg border-2 border-dashed p-12 text-center">
            <p className="text-lg text-muted-foreground">
              No projects yet. Create your first project to get started!
            </p>
            <a
              href="/project/new"
              className="mt-4 inline-block rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
            >
              Create Project
            </a>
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
          <div className="overflow-x-auto rounded-lg border">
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
                </tr>
              </thead>
              <tbody className="divide-y">
                {recentIssues.map((issue) => (
                  <tr key={issue.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                      <a href={`/issue/${issue.displayId}`} className="hover:text-primary">
                        {issue.displayId}
                      </a>
                    </td>
                    <td className="px-4 py-3">
                      <TypeIcon type={issue.type} />
                    </td>
                    <td className="px-4 py-3 font-medium">
                      <a href={`/issue/${issue.displayId}`} className="hover:text-primary">
                        {issue.title}
                      </a>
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
