import type { ComponentType, CSSProperties } from "react";
import Link from "next/link";
import {
  ArrowRightIcon,
  BookOpenTextIcon,
  BugIcon,
  CheckIcon,
  ClockCountdownIcon,
  CubeIcon,
  DiamondIcon,
  GitPullRequestIcon,
  LightningIcon,
  ListBulletsIcon,
  PlusIcon,
  ShieldCheckIcon,
  UsersIcon,
} from "@phosphor-icons/react/ssr";
import { GitHubIcon } from "@/components/github-icon";

const GITHUB_URL = "https://github.com/ultra-hash/Opgrad";

/** Minimal structural type for a Phosphor icon component. */
type IconComponent = ComponentType<{
  className?: string;
  weight?: "thin" | "light" | "regular" | "bold" | "fill" | "duotone";
  "aria-hidden"?: boolean | "true" | "false";
}>;

/** Stagger helper for .reveal entrance animations. */
function reveal(index: number): CSSProperties {
  return { "--reveal-index": index } as CSSProperties;
}

const STACK = [
  "Next.js 16",
  "TypeScript",
  "PostgreSQL",
  "Prisma",
  "Tailwind CSS 4",
  "Docker",
  "Playwright",
  "Zod 4",
];

// ─── Shared mockup primitives (pure CSS, no screenshots, no client JS) ──────

function MockAvatar({ initials }: { initials: string }) {
  return (
    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-muted text-[9px] font-medium text-muted-foreground">
      {initials}
    </span>
  );
}

function Panel({
  label,
  right,
  children,
}: {
  label: string;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-background shadow-[0_2px_8px_rgba(0,0,0,0.45)]">
      <div className="flex items-center justify-between border-b border-border bg-card px-4 py-2.5">
        <span className="font-mono text-[11px] text-muted-foreground">{label}</span>
        {right}
      </div>
      {children}
    </div>
  );
}

// Status pills mirroring the app's StatusBadge, in muted pastel colors.
const STATUS: Record<string, string> = {
  BACKLOG: "bg-muted text-muted-foreground",
  "TO DO": "bg-info-soft text-info",
  "IN PROGRESS": "bg-warning-soft text-warning",
  "IN REVIEW": "bg-danger-soft text-danger",
  DONE: "bg-success-soft text-success",
  SHIPPED: "bg-success-soft text-success",
};

function StatusPill({ status }: { status: string }) {
  return (
    <span
      className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-medium ${STATUS[status] ?? STATUS.BACKLOG}`}
    >
      {status}
    </span>
  );
}

// ─── Hero board mockup ───────────────────────────────────────────────────────

function MockCard({
  id,
  title,
  priority,
  initials,
}: {
  id: string;
  title: string;
  priority: "High" | "Medium" | "Low";
  initials: string;
}) {
  // Monochrome priority — emphasis by ink weight, not hue
  const priorityColor =
    priority === "High"
      ? "bg-foreground"
      : priority === "Medium"
        ? "bg-muted-foreground"
        : "bg-border";
  return (
    <div className="rounded-md border border-border bg-background p-3">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-muted-foreground">{id}</span>
        <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
          <span className={`h-1.5 w-1.5 rounded-full ${priorityColor}`} />
          {priority}
        </span>
      </div>
      <p className="mt-1.5 text-xs leading-snug text-foreground">{title}</p>
      <div className="mt-2.5 flex items-center justify-between">
        <span className="rounded bg-muted px-1.5 py-0.5 text-[9px] text-muted-foreground">
          Story
        </span>
        <MockAvatar initials={initials} />
      </div>
    </div>
  );
}

function MockColumn({
  name,
  dotClass,
  count,
  children,
}: {
  name: string;
  dotClass: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border bg-card p-2.5">
      <div className="mb-2.5 flex items-center gap-2 px-1">
        <span className={`h-2 w-2 rounded-full ${dotClass}`} />
        <span className="text-[11px] font-medium text-foreground">{name}</span>
        <span className="ml-auto text-[10px] text-muted-foreground">{count}</span>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function BoardMockup() {
  return (
    <div className="relative mx-auto mt-14 max-w-5xl">
      <div className="reveal overflow-hidden rounded-xl border border-border bg-background shadow-[0_16px_48px_rgba(0,0,0,0.6)]" style={reveal(2)}>
        {/* Browser chrome */}
        <div className="flex items-center gap-2 border-b border-border bg-card px-4 py-2.5">
          <span className="flex gap-1.5" aria-hidden>
            <span className="h-2.5 w-2.5 rounded-full bg-border" />
            <span className="h-2.5 w-2.5 rounded-full bg-border" />
            <span className="h-2.5 w-2.5 rounded-full bg-border" />
          </span>
          <span className="mx-auto rounded-md bg-muted px-4 py-1 font-mono text-[11px] text-muted-foreground">
            opgrad.dev/project/DEMO/board
          </span>
          <span className="w-10" aria-hidden />
        </div>

        {/* App window */}
        <div className="flex text-left" aria-hidden>
          {/* Sidebar */}
          <aside className="hidden w-52 shrink-0 border-r border-border bg-card p-4 sm:block">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded bg-foreground text-[11px] font-semibold text-background">
                O
              </span>
              <div>
                <p className="text-[11px] font-medium text-foreground">
                  Opgrad Demo
                </p>
                <p className="font-mono text-[9px] text-muted-foreground">DEMO</p>
              </div>
            </div>
            <nav className="mt-5 space-y-0.5 text-[11px]">
              {["Backlog", "Board", "Sprint 12", "Releases", "Repositories"].map(
                (item) => (
                  <p
                    key={item}
                    className={`rounded px-2 py-1.5 ${
                      item === "Board"
                        ? "bg-muted font-medium text-foreground"
                        : "text-muted-foreground"
                    }`}
                  >
                    {item}
                  </p>
                ),
              )}
            </nav>
            <p className="mt-6 px-2 text-[9px] font-medium uppercase tracking-wider text-muted-foreground">
              Sprint 12
            </p>
            <div className="mt-2 px-2">
              <div className="h-1.5 rounded-full bg-muted">
                <div className="h-1.5 w-2/3 rounded-full bg-foreground" />
              </div>
              <p className="mt-1.5 text-[9px] text-muted-foreground">8 of 12 issues done</p>
            </div>
          </aside>

          {/* Board */}
          <main className="min-w-0 flex-1 p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-medium text-foreground">
                Sprint 12 · Board
              </p>
              <span className="flex -space-x-1.5">
                <MockAvatar initials="AL" />
                <MockAvatar initials="MK" />
                <MockAvatar initials="SR" />
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <MockColumn name="To Do" dotClass="bg-muted-foreground" count={4}>
                <MockCard
                  id="DEMO-18"
                  title="Dark mode for release notes"
                  priority="Medium"
                  initials="MK"
                />
                <MockCard
                  id="DEMO-21"
                  title="Rate-limit auth endpoints"
                  priority="High"
                  initials="SR"
                />
              </MockColumn>
              <MockColumn name="In Progress" dotClass="bg-warning" count={3}>
                <MockCard
                  id="DEMO-14"
                  title="Kanban drag-and-drop"
                  priority="High"
                  initials="AL"
                />
                <MockCard
                  id="DEMO-15"
                  title="Sprint burndown chart"
                  priority="Medium"
                  initials="MK"
                />
              </MockColumn>
              <MockColumn name="Done" dotClass="bg-success" count={5}>
                <MockCard
                  id="DEMO-9"
                  title="Issue sub-tasks"
                  priority="Low"
                  initials="SR"
                />
                <MockCard
                  id="DEMO-11"
                  title="Repository links"
                  priority="Medium"
                  initials="AL"
                />
              </MockColumn>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

// ─── Feature-row mockups (colors mirror the app's issue badges) ─────────────

const TYPE_ICON: Record<
  string,
  { icon: IconComponent; className: string; weight: "fill" | "regular" }
> = {
  EPIC: { icon: DiamondIcon, className: "text-foreground", weight: "fill" },
  STORY: { icon: BookOpenTextIcon, className: "text-info", weight: "fill" },
  TASK: { icon: ListBulletsIcon, className: "text-muted-foreground", weight: "regular" },
  BUG: { icon: BugIcon, className: "text-danger", weight: "fill" },
};

function IssueRow({
  depth,
  type,
  id,
  title,
  status,
}: {
  depth: 0 | 1 | 2;
  type: keyof typeof TYPE_ICON;
  id: string;
  title: string;
  status: string;
}) {
  const { icon: Icon, className, weight } = TYPE_ICON[type];
  return (
    <div
      className={`flex items-center gap-2 border-b border-border/60 py-2 pr-4 last:border-b-0 ${
        depth === 1 ? "ml-4 border-l border-border pl-4" : ""
      } ${depth === 2 ? "ml-8 border-l border-border pl-4" : ""}`}
    >
      <Icon className={`h-3.5 w-3.5 shrink-0 ${className}`} weight={weight} aria-hidden />
      <span className="w-14 shrink-0 font-mono text-[10px] text-muted-foreground">
        {id}
      </span>
      <span className="min-w-0 flex-1 truncate text-xs text-foreground">
        {title}
      </span>
      <StatusPill status={status} />
    </div>
  );
}

function IssueTreeMockup() {
  return (
    <Panel
      label="OPS · issue tree"
      right={
        <span className="font-mono text-[10px] text-muted-foreground">7 issues</span>
      }
    >
      <div className="px-2 py-1.5" aria-hidden>
        <IssueRow depth={0} type="EPIC" id="OPS-104" title="Mobile app v2" status="IN PROGRESS" />
        <IssueRow depth={1} type="STORY" id="OPS-118" title="Offline mode" status="IN PROGRESS" />
        <IssueRow depth={2} type="TASK" id="OPS-127" title="Sync engine" status="DONE" />
        <IssueRow depth={2} type="TASK" id="OPS-128" title="Conflict resolution" status="TO DO" />
        <IssueRow depth={1} type="STORY" id="OPS-119" title="Push notifications" status="BACKLOG" />
        <IssueRow depth={0} type="BUG" id="OPS-133" title="Crash on launch (iOS 17)" status="TO DO" />
        <IssueRow depth={0} type="TASK" id="OPS-141" title="Set up error monitoring" status="DONE" />
      </div>
    </Panel>
  );
}

const BURNDOWN = [100, 96, 83, 75, 58, 50, 42, 25, 17, 8];

function BurndownMockup() {
  return (
    <Panel
      label="sprint-12 · burndown"
      right={
        <span className="font-mono text-[10px] text-muted-foreground">
          6 days left
        </span>
      }
    >
      <div className="p-5" aria-hidden>
        <div className="flex h-28 items-end gap-1.5 border-b border-l border-border pb-0 pl-2">
          {BURNDOWN.map((h, i) => (
            <div
              key={i}
              className={`flex-1 rounded-t-sm ${
                i === 5 ? "bg-foreground" : "bg-muted-foreground/25"
              }`}
              style={{ height: `${Math.max(h, 4)}%` }}
            />
          ))}
        </div>
        <div className="mt-2 flex justify-between font-mono text-[9px] text-muted-foreground">
          <span>day 1</span>
          <span>day 6 · today</span>
          <span>day 10</span>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-success" /> 8 done
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-warning" /> 3 in
            progress
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" /> 1 to do
          </span>
          <span className="ml-auto font-mono text-[10px] text-muted-foreground">
            on track for scope freeze
          </span>
        </div>
      </div>
    </Panel>
  );
}

function ReleaseMockup() {
  const releases = [
    {
      version: "v1.2.0",
      name: "Winter release",
      status: "IN PROGRESS",
      issues: "14 issues",
      progress: 62,
      meta: "target Jan 15",
    },
    {
      version: "v1.1.0",
      name: "Holiday polish",
      status: "SHIPPED",
      issues: "22 issues",
      progress: null,
      meta: "shipped Dec 2",
    },
    {
      version: "v1.0.0",
      name: "First stable",
      status: "SHIPPED",
      issues: "41 issues",
      progress: null,
      meta: "shipped Nov 10",
    },
  ];
  return (
    <Panel
      label="releases"
      right={
        <span className="font-mono text-[10px] text-muted-foreground">3 total</span>
      }
    >
      <div aria-hidden>
        {releases.map((r) => (
          <div
            key={r.version}
            className="flex items-center gap-3 border-b border-border/60 px-4 py-3 last:border-b-0"
          >
            <span className="w-14 shrink-0 font-mono text-[11px] text-foreground">
              {r.version}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-foreground">
                {r.name}
              </p>
              <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                {r.issues} · {r.meta}
              </p>
              {r.progress !== null && (
                <div className="mt-1.5 h-1 w-full max-w-40 rounded-full bg-muted">
                  <div
                    className="h-1 rounded-full bg-foreground"
                    style={{ width: `${r.progress}%` }}
                  />
                </div>
              )}
            </div>
            <StatusPill status={r.status} />
          </div>
        ))}
        <div className="px-4 py-2.5">
          <span className="flex items-center gap-1.5 rounded-md border border-dashed border-border px-2.5 py-1.5 text-[11px] text-muted-foreground">
            <PlusIcon className="h-3 w-3" aria-hidden />
            Plan a release
          </span>
        </div>
      </div>
    </Panel>
  );
}

// ─── Alternating feature row (text + product media) ─────────────────────────

function FeatureRow({
  eyebrow,
  title,
  body,
  bullets,
  visual,
  flip = false,
}: {
  eyebrow: string;
  title: string;
  body: string;
  bullets: string[];
  visual: React.ReactNode;
  flip?: boolean;
}) {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
      <div className={flip ? "lg:order-last" : ""}>
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.25em] text-muted-foreground">
          {eyebrow}
        </p>
        <h3 className="mt-3 font-serif text-2xl font-medium tracking-[-0.02em] text-foreground sm:text-3xl">
          {title}
        </h3>
        <p className="mt-4 leading-relaxed text-muted-foreground">{body}</p>
        <ul className="mt-6 space-y-2.5 text-sm text-foreground">
          {bullets.map((b) => (
            <li key={b} className="flex items-start gap-3">
              <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-success" weight="bold" aria-hidden />
              {b}
            </li>
          ))}
        </ul>
      </div>
      <div className={flip ? "lg:order-first" : ""}>{visual}</div>
    </div>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default function LandingPage() {
  return (
    <>
      {/* ─── Hero: badge → H1 → sub → CTA trio → product ─── */}
      <section className="relative overflow-hidden">
        <div className="mx-auto max-w-6xl px-4 pb-20 pt-16 sm:px-6 sm:pt-24">
          <div className="max-w-3xl">
            <span className="reveal inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 font-mono text-[11px] text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden />
              open source · AGPL licensed · free forever
            </span>

            <h1
              className="reveal mt-6 text-balance font-serif text-5xl font-medium tracking-[-0.02em] text-foreground sm:text-6xl"
              style={reveal(1)}
            >
              The open-source way to{" "}
              <em className="italic text-primary">plan, track, and ship</em>
            </h1>

            <p
              className="reveal mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg"
              style={reveal(2)}
            >
              Opgrad is project management for modern teams — issues, sprints,
              boards, and releases in one fast tool. Self-host in minutes with
              zero vendor lock-in.
            </p>

            <div className="reveal mt-8 flex flex-col items-start justify-center gap-3 sm:flex-row" style={reveal(3)}>
              <Link
                href="/register"
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-[background-color,transform] hover:bg-primary-hover active:scale-[0.98] sm:w-auto"
              >
                Get started — it&apos;s free
                <ArrowRightIcon className="h-4 w-4" aria-hidden />
              </Link>
              <Link
                href={GITHUB_URL}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-border bg-card px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-muted-foreground/40 hover:bg-muted sm:w-auto"
              >
                <GitHubIcon className="h-4 w-4" />
                View on GitHub
              </Link>
            </div>

            <p className="reveal mt-5 font-mono text-xs text-muted-foreground" style={reveal(4)}>
              docker-ready · postgresql + prisma · no credit card required
            </p>
          </div>

          <BoardMockup />
        </div>
      </section>

      {/* ─── Stack strip: honest social proof for self-hosters ─────────── */}
      <section className="border-y border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-6 sm:px-6 md:flex-row md:gap-8">
          <p className="shrink-0 font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground">
            Built on a stack you already run
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {STACK.map((s) => (
              <span
                key={s}
                className="rounded-full border border-border bg-background px-3 py-1 font-mono text-xs text-muted-foreground"
              >
                {s}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Features: alternating rows + compact grid ─────────────────── */}
      <section id="features" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.25em] text-muted-foreground">
              Features
            </p>
            <h2 className="mt-3 text-balance font-serif text-3xl font-medium tracking-[-0.02em] text-foreground sm:text-4xl">
              Everything your team needs to ship
            </h2>
            <p className="mt-4 text-muted-foreground">
              No plugin marketplace, no per-seat pricing games. Just the tools
              a delivery team actually uses, in one coherent product.
            </p>
          </div>

          <div className="mt-16 space-y-20 sm:mt-20 sm:space-y-28">
            <FeatureRow
              eyebrow="Issues"
              title="Every issue type, one hierarchy"
              body="Epics, stories, tasks, bugs, and sub-tasks live in one tree — with comments and full activity history where the work happens."
              bullets={[
                "Epic → story → task → sub-task hierarchy",
                "Comments and activity history per issue",
                "Priority, status, and type baked in",
              ]}
              visual={<IssueTreeMockup />}
            />
            <FeatureRow
              flip
              eyebrow="Boards & sprints"
              title="Plans that stay honest"
              body="Kanban and scrum boards that stay fast with hundreds of issues. Plan sprints, watch the burndown, and keep scope from creeping."
              bullets={[
                "Kanban and scrum boards",
                "Sprint planning with capacity at a glance",
                "A burndown that tells the truth",
              ]}
              visual={<BurndownMockup />}
            />
            <FeatureRow
              eyebrow="Releases"
              title="Ship with a changelog users can read"
              body="Group issues into releases, track what's in and what slipped, and publish notes your users will actually understand."
              bullets={[
                "Milestone-based release planning",
                "Scope drift visible before standup",
                "Changelog-ready release history",
              ]}
              visual={<ReleaseMockup />}
            />
          </div>

          {/* Secondary features: compact grid */}
          <div className="mt-20 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: UsersIcon,
                title: "Groups & permissions",
                body: "Admins, members, and guests. Share projects privately with exactly the right people.",
              },
              {
                icon: GitPullRequestIcon,
                title: "Repository links",
                body: "Connect repositories and keep branches, commits, and issues in context.",
              },
              {
                icon: ClockCountdownIcon,
                title: "Activity & history",
                body: "Every change recorded — who did what, when, and why.",
              },
              {
                icon: LightningIcon,
                title: "Fast & type-safe",
                body: "Strict TypeScript and Zod end to end. Server-rendered, instant loads.",
              },
            ].map(({ icon: Icon, title, body }) => (
              <div
                key={title}
                className="rounded-xl border border-border bg-background p-5 transition-shadow hover:shadow-[0_2px_8px_rgba(0,0,0,0.45)]"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-foreground">
                  <Icon className="h-4 w-4" weight="fill" aria-hidden />
                </span>
                <h3 className="mt-3.5 text-sm font-semibold text-foreground">
                  {title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Quick start ────────────────────────────────────────────────── */}
      <section
        id="quickstart"
        className="scroll-mt-20 border-t border-border bg-card"
      >
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-2">
          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.25em] text-muted-foreground">
              Quick start
            </p>
            <h2 className="mt-3 font-serif text-3xl font-medium tracking-[-0.02em] text-foreground sm:text-4xl">
              Run it in minutes
            </h2>
            <p className="mt-4 text-muted-foreground">
              Opgrad is a standard Next.js + PostgreSQL app. Clone it, point it
              at a database, and you have a fully working tracker you own.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-foreground">
              {[
                "One-command Docker setup with PostgreSQL",
                "Prisma schema and seed data included",
                "Strict TypeScript + Zod end to end",
                "Playwright test suite out of the box",
              ].map((item) => (
                <li key={item} className="flex items-center gap-3">
                  <CheckIcon className="h-4 w-4 shrink-0 text-success" weight="bold" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="overflow-hidden rounded-xl border border-border bg-background shadow-[0_2px_8px_rgba(0,0,0,0.45)]">
            <div className="flex items-center gap-2 border-b border-border bg-card px-4 py-2.5">
              <span className="flex gap-1.5" aria-hidden>
                <span className="h-2.5 w-2.5 rounded-full bg-border" />
                <span className="h-2.5 w-2.5 rounded-full bg-border" />
                <span className="h-2.5 w-2.5 rounded-full bg-border" />
              </span>
              <span className="ml-2 font-mono text-[11px] text-muted-foreground">
                terminal
              </span>
            </div>
            <pre className="overflow-x-auto p-5 font-mono text-[13px] leading-7 text-foreground">
              <code>
                <span className="text-muted-foreground">$</span> git clone{" "}
                {GITHUB_URL}.git{"\n"}
                <span className="text-muted-foreground">$</span> cd opgrad{"\n"}
                <span className="text-muted-foreground">$</span> docker compose up -d{"\n"}
                <span className="text-muted-foreground">$</span> npm install{"\n"}
                <span className="text-muted-foreground">$</span> npm run db:init{"\n"}
                <span className="text-muted-foreground">$</span> npm run dev{"\n"}
                <span className="text-success">
                  {"→ "}Opgrad ready on http://localhost:3000
                </span>
              </code>
            </pre>
          </div>
        </div>
      </section>

      {/* ─── Open source ───────────────────────────────────────────────── */}
      <section
        id="open-source"
        className="scroll-mt-20 border-t border-border"
      >
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-balance font-serif text-3xl font-medium tracking-[-0.02em] text-foreground sm:text-4xl">
              Open source from day one
            </h2>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              One codebase, every feature. Read it, fork it, run it on your own
              infrastructure — and keep your data under your control.
            </p>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-3">
            {[
              {
                icon: ShieldCheckIcon,
                chip: "bg-success-soft text-success",
                title: "AGPL licensed",
                body: "Read every line, file an issue, or send a pull request. No CLA games, no license surprises.",
              },
              {
                icon: CubeIcon,
                chip: "bg-info-soft text-info",
                title: "Your infrastructure",
                body: "Your servers, your Postgres, your rules. Data never leaves your network.",
              },
              {
                icon: DiamondIcon,
                chip: "bg-danger-soft text-danger",
                title: "No open-core bait",
                body: "Every feature ships in the public repo. No paid tier, no per-seat pricing, no upsell.",
              },
            ].map(({ icon: Icon, chip, title, body }) => (
              <div
                key={title}
                className="rounded-xl border border-border bg-background p-6"
              >
                <span
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-lg ${chip}`}
                >
                  <Icon className="h-4.5 w-4.5" weight="fill" aria-hidden />
                </span>
                <h3 className="mt-4 text-sm font-semibold text-foreground">
                  {title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {body}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href={GITHUB_URL}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-[background-color,transform] hover:bg-primary-hover active:scale-[0.98] sm:w-auto"
            >
              <GitHubIcon className="h-4 w-4" />
              Star on GitHub
            </Link>
            <Link
              href="/register"
              className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-border px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-muted-foreground/40 hover:bg-muted sm:w-auto"
            >
              Try the live demo
              <ArrowRightIcon className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      {/* ─── Final CTA: repeat the hero promise ────────────────────────── */}
      <section className="border-t border-border bg-card">
        <div className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6 sm:py-28">
          <h2 className="text-balance font-serif text-3xl font-medium tracking-[-0.02em] text-foreground sm:text-4xl">
            Start your first sprint tonight
          </h2>
          <p className="mt-4 text-muted-foreground">
            Set up in minutes. Invite your team. Delete the other six tabs.
          </p>
          <Link
            href="/register"
            className="mt-8 inline-flex items-center gap-2 rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground transition-[background-color,transform] hover:bg-primary-hover active:scale-[0.98]"
          >
            Create your workspace
            <ArrowRightIcon className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </section>
    </>
  );
}