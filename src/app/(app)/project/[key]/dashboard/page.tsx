import { notFound } from "next/navigation";
import Link from "next/link";
import type { ComponentType } from "react";
import {
  CheckCircleIcon,
  CircleNotchIcon,
  FlagBannerIcon,
  ListBulletsIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { canViewProject, getProjectMemberUsers } from "@/lib/projects";
import { formatDate } from "@/lib/utils";
import { SprintBurndownChart, type BurndownPoint } from "@/components/sprint-burndown-chart";

// ─── Project dashboard: sprint burndown, releases, and member workload ──────
//
// A server-rendered analytics hub for a single project:
//   1. Headline stats (total / done / open / completion)
//   2. Sprint burndown — ideal vs actual remaining issues per day, derived
//      from status-change history (falls back to updatedAt for issues that
//      were seeded or created directly as done)
//   3. Release progress per release
//   4. Workload table — tasks allocated to each member (plus Unassigned)
//
// Visibility follows the rest of the project: private projects 404 for
// non-members.

const DONE_STATUSES = new Set(["DONE", "CLOSED"]);

const SPRINT_STATUS_STYLES: Record<string, string> = {
  PLANNING: "bg-muted text-muted-foreground",
  ACTIVE: "bg-info-soft text-info",
  COMPLETED: "bg-success-soft text-success",
  CANCELLED: "bg-danger-soft text-danger",
};

const RELEASE_STATUS_STYLES: Record<string, string> = {
  PLANNED: "bg-muted text-muted-foreground",
  IN_PROGRESS: "bg-info-soft text-info",
  RELEASED: "bg-success-soft text-success",
  CLOSED: "bg-danger-soft text-danger",
};

const RELEASE_STATUS_LABELS: Record<string, string> = {
  PLANNED: "Planned",
  IN_PROGRESS: "In progress",
  RELEASED: "Released",
  CLOSED: "Closed",
};

/** Minimal structural type for a Phosphor icon component. */
type IconComponent = ComponentType<{
  className?: string;
  weight?: "thin" | "light" | "regular" | "bold" | "fill" | "duotone";
  "aria-hidden"?: boolean | "true" | "false";
}>;

// ─── Small presentational helpers (module scope: no components in render) ───

function StatCard({
  icon: Icon,
  label,
  value,
}: {
  icon: IconComponent;
  label: string;
  value: string | number;
}) {
  return (
    <div className="rounded-xl border bg-card p-4" data-testid={`stat-${label.toLowerCase().replace(/\s+/g, "-")}`}>
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className="h-4 w-4" weight="fill" aria-hidden />
        <span className="text-xs font-medium">{label}</span>
      </div>
      <p className="mt-2 font-serif text-2xl font-medium tabular-nums">{value}</p>
    </div>
  );
}

function ProgressBar({ pct, className = "" }: { pct: number; className?: string }) {
  return (
    <span
      className={`block h-1.5 w-full overflow-hidden rounded-full bg-muted ${className}`}
      aria-hidden
    >
      <span
        className="block h-full rounded-full bg-primary transition-all"
        style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
      />
    </span>
  );
}

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}

type Workload = { total: number; done: number; points: number; openPoints: number };

const EMPTY_WORKLOAD: Workload = { total: 0, done: 0, points: 0, openPoints: 0 };

/**
 * Burndown series for one sprint: one point per calendar day from start to
 * end (inclusive). `ideal` burns the scope down linearly to zero; `remaining`
 * counts issues whose first completion (DONE/CLOSED history entry, or
 * updatedAt when no transition was recorded) falls on or before that day.
 */
function burndownSeries(
  issueIds: string[],
  start: Date,
  end: Date,
  completedAt: Map<string, Date>
): BurndownPoint[] {
  const scope = issueIds.length;
  const startDay = new Date(start);
  startDay.setHours(0, 0, 0, 0);
  const dayCount = Math.max(
    1,
    Math.ceil((end.getTime() - startDay.getTime()) / 86_400_000) + 1
  );

  const points: BurndownPoint[] = [];
  for (let i = 0; i < dayCount; i++) {
    const dayEnd = new Date(startDay);
    dayEnd.setDate(dayEnd.getDate() + i);
    dayEnd.setHours(23, 59, 59, 999);
    const completed = issueIds.filter((id) => {
      const at = completedAt.get(id);
      return at !== undefined && at <= dayEnd;
    }).length;
    points.push({
      day: dayEnd.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      ideal: Math.round((scope * (dayCount - 1 - i)) / Math.max(1, dayCount - 1)),
      remaining: scope - completed,
    });
  }
  return points;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ key: string }>;
}): Promise<Metadata> {
  const { key } = await params;
  const project = await prisma.project.findUnique({ where: { key } });
  return {
    title: project ? `Dashboard — ${project.name}` : "Project Not Found",
  };
}

export default async function ProjectDashboardPage({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  const currentUser = await getCurrentUser();

  const project = await prisma.project.findUnique({
    where: { key },
    select: {
      id: true,
      key: true,
      name: true,
      description: true,
      icon: true,
      lead: { select: { name: true } },
    },
  });
  if (!project) notFound();

  // Private projects are only visible to their members and site admins
  if (!(await canViewProject(currentUser, project.id))) {
    notFound();
  }

  const [issues, completions, sprints, releases, members] = await Promise.all([
    prisma.issue.findMany({
      where: { projectId: project.id },
      select: {
        id: true,
        status: true,
        storyPoints: true,
        updatedAt: true,
        assignee: { select: { id: true, name: true } },
        sprints: { select: { sprintId: true } },
      },
    }),
    // Every recorded transition into DONE/CLOSED, oldest first, so the
    // burndown can date each issue's completion.
    prisma.issueHistory.findMany({
      where: {
        issue: { projectId: project.id },
        field: "status",
        newValue: { in: ["DONE", "CLOSED"] },
      },
      select: { issueId: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.sprint.findMany({
      where: { projectId: project.id },
      select: {
        id: true,
        name: true,
        status: true,
        startDate: true,
        endDate: true,
        goal: true,
        issues: { select: { issueId: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.release.findMany({
      where: { projectId: project.id },
      select: {
        id: true,
        name: true,
        status: true,
        releasedAt: true,
        issues: { select: { status: true } },
      },
      orderBy: [
        { releasedAt: { sort: "desc", nulls: "last" } },
        { name: "asc" },
      ],
    }),
    getProjectMemberUsers(project.id),
  ]);

  // ─── Headline stats ────────────────────────────────────────────────────────
  const total = issues.length;
  const done = issues.filter((i) => DONE_STATUSES.has(i.status)).length;
  const open = total - done;
  const completionPct = total === 0 ? 0 : Math.round((done / total) * 100);

  // ─── Completion dates for the burndown ────────────────────────────────────
  const completedAt = new Map<string, Date>();
  for (const entry of completions) {
    if (!completedAt.has(entry.issueId)) {
      completedAt.set(entry.issueId, entry.createdAt);
    }
  }
  for (const issue of issues) {
    // Done without a recorded transition (seeded or created as done):
    // approximate the completion with the last update.
    if (DONE_STATUSES.has(issue.status) && !completedAt.has(issue.id)) {
      completedAt.set(issue.id, issue.updatedAt);
    }
  }

  // ─── Sprint burndown data ─────────────────────────────────────────────────
  const sprintData = sprints.map((sprint) => {
    const ids = sprint.issues.map((si) => si.issueId);
    const scope = ids.length;
    const sprintDone = ids.filter((id) => {
      const issue = issues.find((i) => i.id === id);
      return issue ? DONE_STATUSES.has(issue.status) : false;
    }).length;
    const series =
      scope > 0 && sprint.startDate && sprint.endDate
        ? burndownSeries(ids, sprint.startDate, sprint.endDate, completedAt)
        : null;
    return { ...sprint, issueIds: ids, scope, sprintDone, series };
  });

  // ─── Release progress ─────────────────────────────────────────────────────
  const releaseData = releases.map((release) => {
    const releaseTotal = release.issues.length;
    const releaseDone = release.issues.filter((i) =>
      DONE_STATUSES.has(i.status)
    ).length;
    return {
      ...release,
      total: releaseTotal,
      done: releaseDone,
      pct: releaseTotal === 0 ? 0 : Math.round((releaseDone / releaseTotal) * 100),
    };
  });

  // ─── Member workload ──────────────────────────────────────────────────────
  const workloadByMember = new Map<string, Workload>();
  const unassigned: Workload = { ...EMPTY_WORKLOAD };
  for (const issue of issues) {
    const target = issue.assignee
      ? workloadByMember.get(issue.assignee.id) ?? { ...EMPTY_WORKLOAD }
      : unassigned;
    const points = issue.storyPoints ?? 0;
    const isDone = DONE_STATUSES.has(issue.status);
    target.total += 1;
    target.points += points;
    if (isDone) target.done += 1;
    else target.openPoints += points;
    if (issue.assignee) workloadByMember.set(issue.assignee.id, target);
  }
  const workloadRows = [
    ...members.map((m) => ({
      id: m.id,
      name: m.name,
      workload: workloadByMember.get(m.id) ?? { ...EMPTY_WORKLOAD },
    })),
    ...(unassigned.total > 0
      ? [{ id: null, name: "Unassigned", workload: unassigned }]
      : []),
  ];

  const hasSprintData = sprintData.length > 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8" data-testid="project-dashboard">
      {/* Breadcrumb */}
      <Link
        href={`/project/${project.key}`}
        className="text-sm text-muted-foreground hover:text-foreground"
      >
        ← {project.name}
      </Link>

      {/* Header */}
      <div className="mt-4 mb-8">
        <h1 className="font-serif text-2xl font-medium tracking-[-0.02em] sm:text-3xl">
          {project.name} — Dashboard
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Sprint burndown, release progress, and workload across the team.
          {project.lead && <> Led by {project.lead.name}.</>}
        </p>
      </div>

      {/* Headline stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={ListBulletsIcon} label="Total Issues" value={total} />
        <StatCard icon={CheckCircleIcon} label="Done" value={done} />
        <StatCard icon={CircleNotchIcon} label="Open" value={open} />
        <StatCard icon={FlagBannerIcon} label="Completion" value={`${completionPct}%`} />
      </div>

      {/* Sprint burndown */}
      <section className="mt-10" data-testid="sprint-burndown-section">
        <h2 className="text-xl font-semibold">Sprint Burndown</h2>
        {!hasSprintData ? (
          <p className="mt-3 text-sm text-muted-foreground">
            No sprints yet. Create a sprint to track its burndown here.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            {sprintData.map((sprint) => (
              <div
                key={sprint.id}
                className="rounded-xl border bg-card p-4"
                data-testid={`burndown-${sprint.name}`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold">{sprint.name}</h3>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium uppercase ${
                      SPRINT_STATUS_STYLES[sprint.status] ?? "bg-muted text-muted-foreground"
                    }`}
                    data-testid={`burndown-status-${sprint.name}`}
                  >
                    {sprint.status.replace(/_/g, " ")}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {sprint.startDate && sprint.endDate
                      ? `${formatDate(sprint.startDate)} → ${formatDate(sprint.endDate)}`
                      : sprint.startDate
                        ? `from ${formatDate(sprint.startDate)}`
                        : sprint.endDate
                          ? `until ${formatDate(sprint.endDate)}`
                          : "no dates"}
                  </span>
                  <span className="ml-auto flex items-center gap-3 text-xs text-muted-foreground">
                    <span>
                      Scope <strong className="text-foreground">{sprint.scope}</strong>
                    </span>
                    <span>
                      Done <strong className="text-foreground">{sprint.sprintDone}</strong>
                    </span>
                    <span>
                      Remaining{" "}
                      <strong className="text-foreground">
                        {sprint.scope - sprint.sprintDone}
                      </strong>
                    </span>
                  </span>
                </div>
                {sprint.goal && (
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">Goal:</span>{" "}
                    {sprint.goal}
                  </p>
                )}
                <div className="mt-3">
                  {sprint.series ? (
                    <SprintBurndownChart data={sprint.series} />
                  ) : (
                    <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                      {sprint.scope === 0
                        ? "No issues in this sprint yet."
                        : "Set start and end dates to chart the burndown."}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Releases */}
      <section className="mt-10" data-testid="releases-section">
        <h2 className="text-xl font-semibold">Releases</h2>
        {releaseData.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            No releases yet. Create one to track progress here.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-xl border bg-card">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="px-4 py-2.5 font-medium">Release</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Issues</th>
                  <th className="px-4 py-2.5 font-medium">Done</th>
                  <th className="w-48 px-4 py-2.5 font-medium">Progress</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {releaseData.map((release) => (
                  <tr
                    key={release.id}
                    data-testid={`dashboard-release-${release.name}`}
                  >
                    <td className="px-4 py-2.5">
                      <Link
                        href={`/project/${project.key}/releases/${release.id}`}
                        className="font-medium hover:text-primary"
                      >
                        {release.name}
                      </Link>
                      {release.releasedAt && (
                        <span className="ml-2 text-xs text-muted-foreground">
                          shipped {formatDate(release.releasedAt)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium uppercase ${
                          RELEASE_STATUS_STYLES[release.status] ??
                          "bg-muted text-muted-foreground"
                        }`}
                      >
                        {RELEASE_STATUS_LABELS[release.status] ?? release.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 tabular-nums">{release.total}</td>
                    <td className="px-4 py-2.5 tabular-nums">{release.done}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <ProgressBar pct={release.pct} />
                        <span className="w-9 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                          {release.pct}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Members & workload */}
      <section className="mt-10" data-testid="members-section">
        <h2 className="flex items-center gap-2 text-xl font-semibold">
          <UsersThreeIcon className="h-5 w-5 text-muted-foreground" aria-hidden />
          Members &amp; Workload
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Tasks allocated to each member of the project.
        </p>
        {workloadRows.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No members yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-xl border bg-card">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="px-4 py-2.5 font-medium">Member</th>
                  <th className="px-4 py-2.5 font-medium">Assigned</th>
                  <th className="px-4 py-2.5 font-medium">Open</th>
                  <th className="px-4 py-2.5 font-medium">Done</th>
                  <th className="px-4 py-2.5 font-medium">Points</th>
                  <th className="w-48 px-4 py-2.5 font-medium">Completion</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {workloadRows.map((row) => {
                  const pct =
                    row.workload.total === 0
                      ? 0
                      : Math.round((row.workload.done / row.workload.total) * 100);
                  return (
                    <tr key={row.id ?? "unassigned"} data-testid={`workload-${row.name}`}>
                      <td className="px-4 py-2.5">
                        <span className="flex items-center gap-2">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-medium text-foreground">
                            {row.id ? initialsOf(row.name) : "–"}
                          </span>
                          <span className="font-medium">{row.name}</span>
                        </span>
                      </td>
                      <td className="px-4 py-2.5 tabular-nums">{row.workload.total}</td>
                      <td className="px-4 py-2.5 tabular-nums">
                        {row.workload.total - row.workload.done}
                      </td>
                      <td className="px-4 py-2.5 tabular-nums">{row.workload.done}</td>
                      <td className="px-4 py-2.5 text-xs tabular-nums text-muted-foreground">
                        {row.workload.points}
                        {row.workload.openPoints > 0 && (
                          <span>
                            {" "}
                            ({row.workload.openPoints} open)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <ProgressBar pct={pct} />
                          <span className="w-9 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                            {pct}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}