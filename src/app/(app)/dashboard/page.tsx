import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import type { ComponentType, ReactNode } from "react";
import {
  ArrowsLeftRightIcon,
  ChatCircleTextIcon,
  CheckCircleIcon,
  CircleNotchIcon,
  FlagBannerIcon,
  FolderIcon,
  LightningIcon,
  ListBulletsIcon,
  LockIcon,
  RocketLaunchIcon,
  SquaresFourIcon,
  TrashIcon,
} from "@phosphor-icons/react/ssr";
import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { visibleProjectFilter } from "@/lib/projects";
import { formatDate, formatRelativeTime, truncate } from "@/lib/utils";
import {
  StatusBadge,
  TypeIcon,
  PriorityDot,
  AssigneeChip,
  LIST_WIDTHS,
  LIST_LIMIT,
  LIST_MIN_WIDTH,
} from "@/components/issue-badges";
import { DeleteButton } from "@/components/delete-button";
import { ProjectIcon } from "@/components/project-icon";

// ─── Dashboard: everything the team says and does, in one place ─────────────
//
// The dashboard is the post-login hub. It mirrors what the landing page
// promises — issues, sprints, releases, and activity — by surfacing:
//   1. Stats across every project the user can see
//   2. A merged activity timeline (comments, field changes, releases)
//   3. The user's own open work
//   4. Projects and recent issues (as before)
//
// Every query is scoped through visibleProjectFilter() so private projects
// stay private.

/** Sticky table header cell: solid surface so rows scroll beneath it. */
const TH =
  "sticky top-0 z-10 bg-muted px-4 py-2.5 text-left font-medium text-muted-foreground";

/** Minimal structural type for a Phosphor icon component. */
type IconComponent = ComponentType<{
  className?: string;
  weight?: "thin" | "light" | "regular" | "bold" | "fill" | "duotone";
  "aria-hidden"?: boolean | "true" | "false";
}>;

/** Human labels for audited issue fields in the activity timeline. */
const FIELD_LABELS: Record<string, string> = {
  status: "status",
  priority: "priority",
  title: "title",
  assignee: "assignee",
  release: "release",
  repository: "repository",
  storyPoints: "story points",
  dueDate: "due date",
  labels: "labels",
};

type ActivityItem = {
  id: string;
  kind: "comment" | "change" | "release";
  userName: string | null;
  createdAt: Date;
  issue?: { displayId: string; projectKey: string };
  release?: { name: string; projectKey: string };
  body?: string;
  field?: string;
  oldValue?: string | null;
  newValue?: string | null;
};

const KIND_ICON: Record<ActivityItem["kind"], IconComponent> = {
  comment: ChatCircleTextIcon,
  change: ArrowsLeftRightIcon,
  release: FlagBannerIcon,
};

const KIND_TINT: Record<ActivityItem["kind"], string> = {
  comment: "bg-info-soft text-info",
  change: "bg-muted text-muted-foreground",
  release: "bg-success-soft text-success",
};

/** Shape of a project row as fetched for the project cards. */
type ProjectCardData = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  icon: string | null;
  isPublic: boolean;
  lead: { name: string; avatarUrl: string | null } | null;
  members: { userId: string }[];
  _count: { issues: number };
};

// ─── Stat card ───────────────────────────────────────────────────────────────

function StatCard({
  icon: Icon,
  label,
  value,
}: {
  icon: IconComponent;
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className="h-4 w-4" weight="fill" aria-hidden />
        <span className="text-xs font-medium">{label}</span>
      </div>
      <p className="mt-2 font-serif text-2xl font-medium tabular-nums">
        {value}
      </p>
    </div>
  );
}

// ─── Activity timeline row ───────────────────────────────────────────────────

function ActivityRow({ item }: { item: ActivityItem }) {
  const Icon = KIND_ICON[item.kind];
  const who = (
    <span className="font-medium text-foreground">
      {item.userName ?? "Someone"}
    </span>
  );

  let content: ReactNode;
  if (item.kind === "comment" && item.issue) {
    content = (
      <>
        {who} commented on{" "}
        <Link
          href={`/issue/${item.issue.displayId}`}
          className="font-mono text-xs text-primary hover:underline"
        >
          {item.issue.displayId}
        </Link>
        {item.body && (
          <span className="text-muted-foreground">
            : “{truncate(item.body.replace(/\s+/g, " ").trim(), 90)}”
          </span>
        )}
      </>
    );
  } else if (item.kind === "change" && item.issue) {
    content = (
      <>
        {who} changed{" "}
        <span className="font-medium">
          {FIELD_LABELS[item.field ?? ""] ?? item.field}
        </span>{" "}
        on{" "}
        <Link
          href={`/issue/${item.issue.displayId}`}
          className="font-mono text-xs text-primary hover:underline"
        >
          {item.issue.displayId}
        </Link>{" "}
        <span className="text-muted-foreground">
          {item.oldValue ?? "—"} → {item.newValue ?? "—"}
        </span>
      </>
    );
  } else if (item.kind === "release" && item.release) {
    content = (
      <>
        {who} updated release{" "}
        <Link
          href={`/project/${item.release.projectKey}/releases`}
          className="font-mono text-xs text-primary hover:underline"
        >
          {item.release.name}
        </Link>{" "}
        <span className="text-muted-foreground">
          ({item.release.projectKey}) {item.oldValue ?? "—"} →{" "}
          {item.newValue ?? "—"}
        </span>
      </>
    );
  } else {
    return null;
  }

  return (
    <li className="flex items-start gap-3" data-testid="dashboard-activity">
      <span
        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${KIND_TINT[item.kind]}`}
      >
        <Icon className="h-3.5 w-3.5" weight="fill" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 text-xs leading-relaxed">
        <p>{content}</p>
        <p className="mt-0.5 text-muted-foreground">
          {formatRelativeTime(item.createdAt)}
        </p>
      </div>
    </li>
  );
}

// ─── Project Card ────────────────────────────────────────────────────────────

function ProjectCard({ project }: { project: ProjectCardData }) {
  return (
    <div className="group relative rounded-xl border bg-card p-5 transition-all hover:border-muted-foreground/30 hover:shadow-[0_2px_8px_rgba(0,0,0,0.45)]">
      {/* Stretched link: keeps whole-card navigation without nesting a button inside <a> */}
      <Link
        href={`/project/${project.key}`}
        className="absolute inset-0"
        aria-label={project.name}
      />

      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          {project.icon ? (
            <ProjectIcon icon={project.icon} className="text-2xl" />
          ) : (
            <FolderIcon className="h-6 w-6 text-muted-foreground" weight="fill" aria-hidden />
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
                  <LockIcon className="h-3 w-3" aria-hidden />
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
            className="rounded p-1 text-muted-foreground opacity-0 transition-all hover:bg-danger-soft hover:text-danger focus-visible:opacity-100 disabled:opacity-50 group-hover:opacity-100"
          >
            <TrashIcon className="h-4 w-4" aria-hidden />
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
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-muted text-[10px] font-medium text-foreground">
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

// ─── Page ────────────────────────────────────────────────────────────────────

export default async function DashboardPage() {
  // Private projects are only visible to their members and site admins
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=/dashboard`);
  }
  const visible = visibleProjectFilter(user);

  const [
    projects,
    recentIssues,
    statusGroups,
    projectCount,
    activeSprints,
    plannedReleases,
    myIssues,
    comments,
    issueChanges,
    releaseChanges,
  ] = await Promise.all([
    prisma.project.findMany({
      where: visible,
      include: {
        lead: { select: { name: true, avatarUrl: true } },
        members: { select: { userId: true } },
        _count: { select: { issues: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 10,
    }),
    prisma.issue.findMany({
      where: { project: visible },
      include: {
        project: { select: { key: true, name: true } },
        assignee: { select: { name: true, avatarUrl: true } },
        _count: { select: { subtasks: true, comments: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: LIST_LIMIT,
    }),
    prisma.issue.groupBy({
      by: ["status"],
      where: { project: visible },
      _count: { _all: true },
    }),
    prisma.project.count({ where: visible }),
    prisma.sprint.count({ where: { project: visible, status: "ACTIVE" } }),
    prisma.release.count({
      where: { project: visible, status: { in: ["PLANNED", "IN_PROGRESS"] } },
    }),
    prisma.issue.findMany({
      where: {
        project: visible,
        assigneeId: user.id,
        status: { notIn: ["DONE", "CLOSED"] },
      },
      include: { project: { select: { key: true } } },
      orderBy: { updatedAt: "desc" },
      take: 6,
    }),
    // ─── Activity sources (everything said & done) ───
    prisma.comment.findMany({
      where: { issue: { project: visible } },
      include: {
        user: { select: { name: true } },
        issue: {
          select: { displayId: true, project: { select: { key: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.issueHistory.findMany({
      where: { issue: { project: visible } },
      include: {
        user: { select: { name: true } },
        issue: {
          select: { displayId: true, project: { select: { key: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.releaseHistory.findMany({
      where: { release: { project: visible } },
      include: {
        user: { select: { name: true } },
        release: {
          select: { name: true, project: { select: { key: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
  ]);

  // ─── Derived stats ───
  const countOf = (status: string) =>
    statusGroups.find((g) => g.status === status)?._count._all ?? 0;
  const openIssues =
    countOf("BACKLOG") +
    countOf("TO_DO") +
    countOf("IN_PROGRESS") +
    countOf("IN_REVIEW");
  const doneIssues = countOf("DONE") + countOf("CLOSED");

  // ─── Merge the three activity sources into one timeline ───
  const activity: ActivityItem[] = [
    ...comments.map((c) => ({
      id: `c-${c.id}`,
      kind: "comment" as const,
      userName: c.user?.name ?? null,
      createdAt: c.createdAt,
      issue: { displayId: c.issue.displayId, projectKey: c.issue.project.key },
      body: c.body,
    })),
    ...issueChanges.map((h) => ({
      id: `h-${h.id}`,
      kind: "change" as const,
      userName: h.user?.name ?? null,
      createdAt: h.createdAt,
      issue: { displayId: h.issue.displayId, projectKey: h.issue.project.key },
      field: h.field,
      oldValue: h.oldValue,
      newValue: h.newValue,
    })),
    ...releaseChanges.map((h) => ({
      id: `r-${h.id}`,
      kind: "release" as const,
      userName: h.user?.name ?? null,
      createdAt: h.createdAt,
      release: { name: h.release.name, projectKey: h.release.project.key },
      field: h.field,
      oldValue: h.oldValue,
      newValue: h.newValue,
    })),
  ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const activityFeed = activity.slice(0, 15);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Hero */}
      <div className="mb-8 text-center sm:text-left">
        <h1 className="font-serif text-3xl font-medium tracking-[-0.02em] sm:text-4xl">
          Opgrad Dashboard
        </h1>
        <p className="mt-2 text-lg text-muted-foreground">
          Everything your team says and does — issues, activity, sprints, and
          releases in one place.
        </p>
      </div>

      {/* Stats */}
      <div className="mb-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard icon={SquaresFourIcon} label="Projects" value={projectCount} />
        <StatCard icon={ListBulletsIcon} label="Open issues" value={openIssues} />
        <StatCard
          icon={CircleNotchIcon}
          label="In progress"
          value={countOf("IN_PROGRESS")}
        />
        <StatCard icon={CheckCircleIcon} label="Done" value={doneIssues} />
        <StatCard icon={LightningIcon} label="Active sprints" value={activeSprints} />
        <StatCard icon={FlagBannerIcon} label="Open releases" value={plannedReleases} />
      </div>

      {/* Activity + My work */}
      <div className="mb-12 grid gap-6 lg:grid-cols-3">
        {/* Recent activity: everything said & done across visible projects */}
        <section
          className="rounded-xl border bg-card p-5 lg:col-span-2"
          aria-label="Recent activity"
        >
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            <RocketLaunchIcon className="h-4 w-4" weight="fill" aria-hidden />
            Recent activity
          </h2>
          {activityFeed.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nothing yet — comments, issue changes, and release updates will
              appear here as your team works.
            </p>
          ) : (
            <ul className="space-y-3.5">
              {activityFeed.map((item) => (
                <ActivityRow key={item.id} item={item} />
              ))}
            </ul>
          )}
        </section>

        {/* My open work */}
        <section
          className="rounded-xl border bg-card p-5"
          aria-label="My open work"
        >
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            My open work
          </h2>
          {myIssues.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nothing assigned to you right now. Enjoy the calm — or pick
              something up from a project board.
            </p>
          ) : (
            <ul className="space-y-3">
              {myIssues.map((issue) => (
                <li key={issue.id}>
                  <Link
                    href={`/issue/${issue.displayId}`}
                    className="group block rounded-lg border border-transparent p-2 transition-colors hover:border-border hover:bg-muted/30"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {issue.project.key} · {issue.displayId}
                      </span>
                      <StatusBadge status={issue.status} />
                    </div>
                    <p className="mt-1 truncate text-sm font-medium text-foreground group-hover:text-primary">
                      {issue.title}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                      <PriorityDot priority={issue.priority} />
                      <span>{issue.priority}</span>
                      <span>•</span>
                      <TypeIcon type={issue.type} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Projects */}
      <div className="mb-12">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold">Projects</h2>
          {/* Only site admins may create projects */}
          {user?.role === "ADMIN" && (
            <Link
              href="/project/new"
              className="rounded-md bg-primary px-3.5 py-1.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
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
                className="mt-4 inline-block rounded-md bg-primary px-5 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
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
            <table className={`w-full text-sm ${LIST_MIN_WIDTH}`}>
              <thead>
                <tr>
                  <th className={`${TH} ${LIST_WIDTHS.id}`}>ID</th>
                  <th className={`${TH} ${LIST_WIDTHS.type}`}>Type</th>
                  <th className={TH}>Title</th>
                  <th className={`${TH} ${LIST_WIDTHS.id}`}>Project</th>
                  <th className={`${TH} ${LIST_WIDTHS.priority}`}>Priority</th>
                  <th className={`${TH} ${LIST_WIDTHS.assignee}`}>Assignee</th>
                  <th className={`${TH} ${LIST_WIDTHS.status}`}>Status</th>
                  <th className={`${TH} ${LIST_WIDTHS.priority}`}>Updated</th>
                  <th className={`${TH} w-12`} aria-label="Actions" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {recentIssues.map((issue) => (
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
                    <td className={`px-4 py-2.5 text-muted-foreground ${LIST_WIDTHS.id}`}>
                      {issue.project.key}
                    </td>
                    <td className={`px-4 py-2.5 ${LIST_WIDTHS.priority}`}>
                      <div className="flex items-center gap-1.5">
                        <PriorityDot priority={issue.priority} />
                        <span className="truncate text-xs">{issue.priority}</span>
                      </div>
                    </td>
                    <td className={`px-4 py-2.5 ${LIST_WIDTHS.assignee}`}>
                      <AssigneeChip name={issue.assignee?.name ?? null} />
                    </td>
                    <td className={`px-4 py-2.5 ${LIST_WIDTHS.status}`}>
                      <StatusBadge status={issue.status} />
                    </td>
                    <td className={`px-4 py-2.5 text-xs text-muted-foreground ${LIST_WIDTHS.priority}`}>
                      {formatDate(issue.updatedAt)}
                    </td>
                    <td className="w-12 px-4 py-2.5 text-right">
                      <DeleteButton
                        endpoint={`/api/issues/${issue.displayId}`}
                        confirmMessage={`Delete issue ${issue.displayId}?\n\nThis permanently deletes the issue and all of its comments and sub-tasks. This cannot be undone.`}
                        label={`Delete ${issue.displayId}`}
                        className="rounded p-1 text-muted-foreground transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-50"
                      >
                        <TrashIcon className="h-4 w-4" aria-hidden />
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