import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Boxes,
  Bug,
  Check,
  Gem,
  GitPullRequest,
  History,
  ListTodo,
  Plus,
  ShieldCheck,
  Users,
  Zap,
} from "lucide-react";
import { GitHubIcon } from "@/components/github-icon";

const GITHUB_URL = "https://github.com/opgrad/opgrad";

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
    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-500/15 text-[9px] font-medium text-blue-400">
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
    <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/60 shadow-2xl shadow-black/40">
      <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-2.5">
        <span className="font-mono text-[11px] text-zinc-500">{label}</span>
        {right}
      </div>
      {children}
    </div>
  );
}

// Status pills mirroring the app's StatusBadge, in dark-theme colors.
const STATUS: Record<string, string> = {
  BACKLOG: "bg-zinc-800 text-zinc-400",
  "TO DO": "bg-blue-900/40 text-blue-300",
  "IN PROGRESS": "bg-yellow-900/40 text-yellow-300",
  "IN REVIEW": "bg-purple-900/40 text-purple-300",
  DONE: "bg-green-900/40 text-green-300",
  SHIPPED: "bg-green-900/40 text-green-300",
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
  const priorityColor =
    priority === "High"
      ? "bg-blue-500"
      : priority === "Medium"
        ? "bg-zinc-500"
        : "bg-zinc-700";
  return (
    <div className="rounded-md border border-zinc-800 bg-zinc-950/70 p-3">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-zinc-500">{id}</span>
        <span className="flex items-center gap-1 text-[10px] text-zinc-500">
          <span className={`h-1.5 w-1.5 rounded-full ${priorityColor}`} />
          {priority}
        </span>
      </div>
      <p className="mt-1.5 text-xs leading-snug text-zinc-200">{title}</p>
      <div className="mt-2.5 flex items-center justify-between">
        <span className="rounded bg-zinc-800/80 px-1.5 py-0.5 text-[9px] text-zinc-400">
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
    <div className="rounded-lg border border-zinc-800/70 bg-zinc-900/40 p-2.5">
      <div className="mb-2.5 flex items-center gap-2 px-1">
        <span className={`h-2 w-2 rounded-full ${dotClass}`} />
        <span className="text-[11px] font-medium text-zinc-300">{name}</span>
        <span className="ml-auto text-[10px] text-zinc-600">{count}</span>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function BoardMockup() {
  return (
    <div className="relative mx-auto mt-14 max-w-5xl">
      {/* Glow behind the window */}
      <div
        aria-hidden
        className="absolute inset-x-8 top-10 h-full rounded-3xl bg-blue-600/10 blur-3xl"
      />
      <div className="relative overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 shadow-2xl shadow-black/50">
        {/* Browser chrome */}
        <div className="flex items-center gap-2 border-b border-zinc-800 px-4 py-2.5">
          <span className="flex gap-1.5" aria-hidden>
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
          </span>
          <span className="mx-auto rounded-md bg-zinc-800/60 px-4 py-1 font-mono text-[11px] text-zinc-500">
            opgrad.dev/project/DEMO/board
          </span>
          <span className="w-10" aria-hidden />
        </div>

        {/* App window */}
        <div className="flex text-left" aria-hidden>
          {/* Sidebar */}
          <aside className="hidden w-52 shrink-0 border-r border-zinc-800 p-4 sm:block">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded bg-blue-600 text-[11px] font-semibold text-white">
                O
              </span>
              <div>
                <p className="text-[11px] font-medium text-zinc-200">
                  Opgrad Demo
                </p>
                <p className="font-mono text-[9px] text-zinc-600">DEMO</p>
              </div>
            </div>
            <nav className="mt-5 space-y-0.5 text-[11px]">
              {["Backlog", "Board", "Sprint 12", "Releases", "Repositories"].map(
                (item) => (
                  <p
                    key={item}
                    className={`rounded px-2 py-1.5 ${
                      item === "Board"
                        ? "bg-zinc-800/70 font-medium text-zinc-100"
                        : "text-zinc-500"
                    }`}
                  >
                    {item}
                  </p>
                ),
              )}
            </nav>
            <p className="mt-6 px-2 text-[9px] font-medium uppercase tracking-wider text-zinc-600">
              Sprint 12
            </p>
            <div className="mt-2 px-2">
              <div className="h-1.5 rounded-full bg-zinc-800">
                <div className="h-1.5 w-2/3 rounded-full bg-blue-500" />
              </div>
              <p className="mt-1.5 text-[9px] text-zinc-600">8 of 12 issues done</p>
            </div>
          </aside>

          {/* Board */}
          <main className="min-w-0 flex-1 p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-medium text-zinc-200">
                Sprint 12 · Board
              </p>
              <span className="flex -space-x-1.5">
                <MockAvatar initials="AL" />
                <MockAvatar initials="MK" />
                <MockAvatar initials="SR" />
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <MockColumn name="To Do" dotClass="bg-zinc-600" count={4}>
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
              <MockColumn name="In Progress" dotClass="bg-blue-500" count={3}>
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
              <MockColumn name="Done" dotClass="bg-zinc-700" count={5}>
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

const TYPE_ICON: Record<string, { icon: typeof Gem; className: string }> = {
  EPIC: { icon: Gem, className: "text-purple-400" },
  STORY: { icon: BookOpen, className: "text-sky-400" },
  TASK: { icon: ListTodo, className: "text-zinc-500" },
  BUG: { icon: Bug, className: "text-red-400" },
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
  const { icon: Icon, className } = TYPE_ICON[type];
  return (
    <div
      className={`flex items-center gap-2 border-b border-zinc-800/40 py-2 pr-4 last:border-b-0 ${
        depth === 1 ? "ml-4 border-l border-zinc-800/70 pl-4" : ""
      } ${depth === 2 ? "ml-8 border-l border-zinc-800/70 pl-4" : ""}`}
    >
      <Icon className={`h-3.5 w-3.5 shrink-0 ${className}`} aria-hidden />
      <span className="w-14 shrink-0 font-mono text-[10px] text-zinc-500">
        {id}
      </span>
      <span className="min-w-0 flex-1 truncate text-xs text-zinc-200">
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
        <span className="font-mono text-[10px] text-zinc-600">7 issues</span>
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
        <span className="font-mono text-[10px] text-zinc-600">
          6 days left
        </span>
      }
    >
      <div className="p-5" aria-hidden>
        <div className="flex h-28 items-end gap-1.5 border-b border-l border-zinc-800 pb-0 pl-2">
          {BURNDOWN.map((h, i) => (
            <div
              key={i}
              className={`flex-1 rounded-t-sm ${
                i === 5 ? "bg-blue-400" : "bg-blue-500/50"
              }`}
              style={{ height: `${Math.max(h, 4)}%` }}
            />
          ))}
        </div>
        <div className="mt-2 flex justify-between font-mono text-[9px] text-zinc-600">
          <span>day 1</span>
          <span>day 6 · today</span>
          <span>day 10</span>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-zinc-400">
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-green-400" /> 8 done
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-yellow-400" /> 3 in
            progress
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-zinc-600" /> 1 to do
          </span>
          <span className="ml-auto font-mono text-[10px] text-zinc-600">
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
        <span className="font-mono text-[10px] text-zinc-600">3 total</span>
      }
    >
      <div aria-hidden>
        {releases.map((r) => (
          <div
            key={r.version}
            className="flex items-center gap-3 border-b border-zinc-800/40 px-4 py-3 last:border-b-0"
          >
            <span className="w-14 shrink-0 font-mono text-[11px] text-blue-400">
              {r.version}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-zinc-200">
                {r.name}
              </p>
              <p className="mt-0.5 font-mono text-[10px] text-zinc-500">
                {r.issues} · {r.meta}
              </p>
              {r.progress !== null && (
                <div className="mt-1.5 h-1 w-full max-w-40 rounded-full bg-zinc-800">
                  <div
                    className="h-1 rounded-full bg-blue-500"
                    style={{ width: `${r.progress}%` }}
                  />
                </div>
              )}
            </div>
            <StatusPill status={r.status} />
          </div>
        ))}
        <div className="px-4 py-2.5">
          <span className="flex items-center gap-1.5 rounded-md border border-dashed border-zinc-800 px-2.5 py-1.5 text-[11px] text-zinc-500">
            <Plus className="h-3 w-3" aria-hidden />
            Plan a release
          </span>
        </div>
      </div>
    </Panel>
  );
}

// ─── Alternating feature row (Linear pattern: text + product media) ─────────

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
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.25em] text-blue-400">
          {eyebrow}
        </p>
        <h3 className="mt-3 text-2xl font-bold tracking-[-0.03em] text-zinc-50 sm:text-3xl">
          {title}
        </h3>
        <p className="mt-4 leading-relaxed text-zinc-400">{body}</p>
        <ul className="mt-6 space-y-2.5 text-sm text-zinc-300">
          {bullets.map((b) => (
            <li key={b} className="flex items-start gap-3">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" aria-hidden />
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
      {/* ─── Hero: left-aligned, badge → H1 → sub → CTA trio → product ─── */}
      <section className="relative overflow-hidden">
        {/* Grid backdrop */}
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_80%_60%_at_20%_0%,black_20%,transparent_100%)]"
        />
        {/* Blue glow */}
        <div
          aria-hidden
          className="absolute -top-32 left-1/4 h-72 w-[42rem] -translate-x-1/2 rounded-full bg-blue-600/15 blur-[110px]"
        />

        <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-16 sm:px-6 sm:pt-24">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/70 px-3 py-1 font-mono text-[11px] text-zinc-300">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-500" aria-hidden />
              open source · MIT licensed · free forever
            </span>

            <h1 className="mt-6 text-balance text-5xl font-bold tracking-[-0.04em] text-zinc-50 sm:text-6xl">
              The open-source way to{" "}
              <span className="bg-gradient-to-r from-blue-400 to-blue-600 bg-clip-text text-transparent">
                plan, track, and ship
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-400 sm:text-lg">
              Opgrad is project management for modern teams — issues, sprints,
              boards, and releases in one fast tool. Self-host in minutes with
              zero vendor lock-in.
            </p>

            <div className="mt-8 flex flex-col items-start justify-center gap-3 sm:flex-row">
              <Link
                href="/register"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-blue-600 px-5 py-2.5 text-sm font-medium text-white shadow-[0_0_28px_rgba(37,99,235,0.35)] transition-colors hover:bg-blue-500 sm:w-auto"
              >
                Get started — it&apos;s free
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link
                href={GITHUB_URL}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/70 px-5 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:border-zinc-700 hover:bg-zinc-800/70 sm:w-auto"
              >
                <GitHubIcon className="h-4 w-4" />
                View on GitHub
              </Link>
            </div>

            <p className="mt-5 font-mono text-xs text-zinc-600">
              docker-ready · postgresql + prisma · no credit card required
            </p>
          </div>

          <BoardMockup />
        </div>
      </section>

      {/* ─── Stack strip: honest social proof for self-hosters ─────────── */}
      <section className="border-y border-zinc-800/60 bg-zinc-900/30">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-6 sm:px-6 md:flex-row md:gap-8">
          <p className="shrink-0 font-mono text-[11px] uppercase tracking-[0.25em] text-zinc-500">
            Built on a stack you already run
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {STACK.map((s) => (
              <span
                key={s}
                className="rounded-full border border-zinc-800 bg-zinc-950/80 px-3 py-1 font-mono text-xs text-zinc-400"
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
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.25em] text-blue-400">
              Features
            </p>
            <h2 className="mt-3 text-balance text-3xl font-bold tracking-[-0.03em] text-zinc-50 sm:text-4xl">
              Everything your team needs to ship
            </h2>
            <p className="mt-4 text-zinc-400">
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
                icon: Users,
                title: "Groups & permissions",
                body: "Admins, members, and guests. Share projects privately with exactly the right people.",
              },
              {
                icon: GitPullRequest,
                title: "Repository links",
                body: "Connect repositories and keep branches, commits, and issues in context.",
              },
              {
                icon: History,
                title: "Activity & history",
                body: "Every change recorded — who did what, when, and why.",
              },
              {
                icon: Zap,
                title: "Fast & type-safe",
                body: "Strict TypeScript and Zod end to end. Server-rendered, instant loads.",
              },
            ].map(({ icon: Icon, title, body }) => (
              <div
                key={title}
                className="rounded-xl border border-zinc-800/70 bg-zinc-900/30 p-5 transition-colors hover:border-zinc-700"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/10 text-blue-400">
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <h3 className="mt-3.5 text-sm font-semibold text-zinc-100">
                  {title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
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
        className="scroll-mt-20 border-t border-zinc-800/60"
      >
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-2">
          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.25em] text-blue-400">
              Quick start
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-[-0.03em] text-zinc-50 sm:text-4xl">
              Run it in minutes
            </h2>
            <p className="mt-4 text-zinc-400">
              Opgrad is a standard Next.js + PostgreSQL app. Clone it, point it
              at a database, and you have a fully working tracker you own.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-zinc-300">
              {[
                "One-command Docker setup with PostgreSQL",
                "Prisma schema and seed data included",
                "Strict TypeScript + Zod end to end",
                "Playwright test suite out of the box",
              ].map((item) => (
                <li key={item} className="flex items-center gap-3">
                  <Check className="h-4 w-4 shrink-0 text-blue-400" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 shadow-xl shadow-black/40">
            <div className="flex items-center gap-2 border-b border-zinc-800 px-4 py-2.5">
              <span className="flex gap-1.5" aria-hidden>
                <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
                <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
                <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
              </span>
              <span className="ml-2 font-mono text-[11px] text-zinc-500">
                terminal
              </span>
            </div>
            <pre className="overflow-x-auto p-5 font-mono text-[13px] leading-7 text-zinc-300">
              <code>
                <span className="text-blue-400">$</span> git clone{" "}
                {GITHUB_URL}.git{"\n"}
                <span className="text-blue-400">$</span> cd opgrad{"\n"}
                <span className="text-blue-400">$</span> docker compose up -d{"\n"}
                <span className="text-blue-400">$</span> npm install{"\n"}
                <span className="text-blue-400">$</span> npm run db:init{"\n"}
                <span className="text-blue-400">$</span> npm run dev{"\n"}
                <span className="text-zinc-500">
                  {"→ "}Opgrad ready on http://localhost:3000
                </span>
              </code>
            </pre>
          </div>
        </div>
      </section>

      {/* ─── Open source (Supabase "from day one" pattern) ─────────────── */}
      <section
        id="open-source"
        className="scroll-mt-20 border-t border-zinc-800/60"
      >
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-balance text-3xl font-bold tracking-[-0.03em] text-zinc-50 sm:text-4xl">
              Open source from day one
            </h2>
            <p className="mt-4 leading-relaxed text-zinc-400">
              One codebase, every feature. Read it, fork it, run it on your own
              infrastructure — and keep your data under your control.
            </p>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-3">
            {[
              {
                icon: ShieldCheck,
                title: "MIT licensed",
                body: "Read every line, file an issue, or send a pull request. No CLA games, no license surprises.",
              },
              {
                icon: Boxes,
                title: "Your infrastructure",
                body: "Your servers, your Postgres, your rules. Data never leaves your network.",
              },
              {
                icon: Gem,
                title: "No open-core bait",
                body: "Every feature ships in the public repo. No paid tier, no per-seat pricing, no upsell.",
              },
            ].map(({ icon: Icon, title, body }) => (
              <div
                key={title}
                className="rounded-xl border border-zinc-800/70 bg-zinc-900/30 p-6"
              >
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-blue-500/10 text-blue-400">
                  <Icon className="h-4.5 w-4.5" aria-hidden />
                </span>
                <h3 className="mt-4 text-sm font-semibold text-zinc-100">
                  {title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                  {body}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href={GITHUB_URL}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-zinc-100 px-5 py-2.5 text-sm font-medium text-zinc-900 transition-colors hover:bg-white sm:w-auto"
            >
              <GitHubIcon className="h-4 w-4" />
              Star on GitHub
            </Link>
            <Link
              href="/register"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-zinc-800 px-5 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:border-zinc-700 sm:w-auto"
            >
              Try the live demo
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      {/* ─── Final CTA: repeat the hero promise ────────────────────────── */}
      <section className="relative overflow-hidden border-t border-zinc-800/60">
        <div
          aria-hidden
          className="absolute -bottom-40 left-1/2 h-72 w-[42rem] -translate-x-1/2 rounded-full bg-blue-600/10 blur-[110px]"
        />
        <div className="relative mx-auto max-w-3xl px-4 py-20 text-center sm:px-6 sm:py-28">
          <h2 className="text-balance text-3xl font-bold tracking-[-0.03em] text-zinc-50 sm:text-4xl">
            Start your first sprint tonight
          </h2>
          <p className="mt-4 text-zinc-400">
            Set up in minutes. Invite your team. Delete the other six tabs.
          </p>
          <Link
            href="/register"
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-blue-600 px-6 py-3 text-sm font-medium text-white shadow-[0_0_28px_rgba(37,99,235,0.35)] transition-colors hover:bg-blue-500"
          >
            Create your workspace
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </section>
    </>
  );
}