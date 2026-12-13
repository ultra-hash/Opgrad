"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  CheckIcon,
  ArrowRightIcon,
  PauseIcon,
  PlayIcon,
  RocketLaunchIcon,
  XIcon,
} from "@phosphor-icons/react/ssr";

const GITHUB_URL = "https://github.com/ultra-hash/Opgrad";

/**
 * Opgrad motion-graph intro — outcome-oriented product story.
 *
 * Narrative:  docs/motion-intro/NARRATIVE.md
 * Move spec:  docs/motion-intro/CHOREOGRAPHY.md  (every beat, easing, and
 *             the physics/attention reasoning behind it)
 *
 * Motion system: things that enter decelerate (--ease-out-expo), things
 * that arrive land with a spring (--ease-spring), things that travel have
 * mass (--ease-momentum). One hero per scene; spotlight via dimming.
 */

// ─── Scene timeline ──────────────────────────────────────────────────────────

type Scene = {
  id: string;
  /** ms; 0 = terminal scene (player waits for the viewer).
   *  Rule: slide duration ≥ the scene's last animation end + 2s, so every
   *  beat (including the caption entrances) fully lands before the cut and
   *  cross-fades never interrupt running motion. */
  duration: number;
  label: string;
  heading: string;
  outcome: string;
  /** ms after scene start — caption beats, synced to the motion */
  headingAt: number;
  outcomeAt: number;
};

const SCENES: Scene[] = [
  {
    id: "scatter",
    duration: 8200, // last beat 6.1s + ≥2s
    label: "01 · the scatter",
    heading: "Your work is everywhere.",
    outcome: "Your tracker should be the one place it isn't.",
    headingAt: 300,
    outcomeAt: 5400,
  },
  {
    id: "board",
    duration: 8500, // last beat 6.5s + ≥2s
    label: "02 · work moves",
    heading: "Watch work move.",
    outcome: "Every ticket has an owner and a next step.",
    headingAt: 300,
    outcomeAt: 5900,
  },
  {
    id: "sprint",
    duration: 8800, // last beat 6.8s + ≥2s
    label: "03 · honest plans",
    heading: "Plans that stay honest.",
    outcome: "You ship on the date you promised.",
    headingAt: 300,
    outcomeAt: 6200,
  },
  {
    id: "release",
    duration: 8600, // last beat 6.6s + ≥2s
    label: "04 · release day",
    heading: "Release day, minus the panic.",
    outcome: "Scope, status, changelog — one view.",
    headingAt: 300,
    outcomeAt: 5900,
  },
  {
    id: "outcomes",
    duration: 8800, // last beat 6.8s + ≥2s
    label: "05 · measured",
    heading: "The outcome, measured.",
    outcome: "Faster cycles. Fewer meetings. Zero stale tickets.",
    headingAt: 300,
    outcomeAt: 6200,
  },
  {
    id: "cta",
    duration: 0,
    label: "06 · your move",
    heading: "Start your first sprint tonight.",
    outcome: "Open source · AGPL · free forever.",
    headingAt: 200,
    outcomeAt: 600,
  },
];

// ─── Small helpers ───────────────────────────────────────────────────────────

function reveal(index: number): CSSProperties {
  return { "--reveal-index": index } as CSSProperties;
}

/** Eased count-up between two integers, re-runs when remounted. */
function CountUp({
  from,
  to,
  prefix = "",
  suffix = "",
  duration = 1600,
  delay = 0,
}: {
  from: number;
  to: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
  delay?: number;
}) {
  const [value, setValue] = useState(from);
  useEffect(() => {
    let raf = 0;
    let start: number | null = null;
    const timer = window.setTimeout(() => {
      const step = (ts: number) => {
        if (start === null) start = ts;
        const p = Math.min((ts - start) / duration, 1);
        const eased = 1 - Math.pow(1 - p, 3);
        setValue(Math.round(from + (to - from) * eased));
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, delay);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [from, to, duration, delay]);
  return (
    <span className="tabular-nums">
      {prefix}
      {value}
      {suffix}
    </span>
  );
}

const STATUS_CLASS: Record<string, string> = {
  "TO DO": "bg-muted text-muted-foreground",
  "IN PROGRESS": "bg-warning-soft text-warning",
  DONE: "bg-success-soft text-success",
  SHIPPED: "bg-success-soft text-success",
};

function StatusPill({
  status,
  pop = false,
}: {
  status: string;
  /** spring-pop re-trigger (keyed remount) when the status flips */
  pop?: boolean;
}) {
  return (
    <span
      key={pop ? status : undefined}
      className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-medium transition-colors duration-500 ${
        STATUS_CLASS[status] ?? STATUS_CLASS["TO DO"]
      }`}
      style={
        pop
          ? { animation: "mi-pop 350ms var(--ease-spring) both" }
          : undefined
      }
    >
      {status}
    </span>
  );
}

function Panel({
  label,
  right,
  children,
  className = "",
}: {
  label: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`overflow-hidden rounded-xl border border-border bg-background shadow-[0_16px_48px_rgba(0,0,0,0.55)] ${className}`}
    >
      <div className="flex items-center justify-between border-b border-border bg-card px-4 py-2.5">
        <span className="font-mono text-[11px] text-muted-foreground">{label}</span>
        {right}
      </div>
      {children}
    </div>
  );
}

// ─── Scene 1 — the scatter (grab attention) ──────────────────────────────────
// Leveled columns with a cat-whisker fan: each chip tilts slightly outward
// (±8°), pivoting at the edge nearest the logo — the whisker root. Chips
// drop in from above with gravity, landing with an impact squash + rebound
// on a 12px rhythm. The logo is revealed at the END (spring pop + impact
// ring), then the columns recede to 40% so the spotlight lands on it.

// Per-chip drop duration: fall (gravity) → squash → rebound → settle.
// The scatter chain spaces drops by this so the next chip only falls once
// the previous one has fully settled.
const DROP_MS = 700;

const CHIPS = [
  { text: "DM · “any update on OPS-118?”", side: "l", rot: "8deg" },
  { text: "Standup note · who owns sync?", side: "l", rot: "0deg" },
  { text: "Doc · “see comment in sheet”", side: "l", rot: "-8deg" },
  { text: "Email · fwd: fwd: bug?", side: "r", rot: "-8deg" },
  { text: "Old tracker · ticket #4821", side: "r", rot: "0deg" },
  { text: "Memory · “we fixed that, right?”", side: "r", rot: "8deg" },
];

function SceneScatter() {
  // Random ORDER + random tilt, sequential chain: chip k drops only once
  // chip k−1 has fully settled (DROP_MS) plus a small random gap. Tilt is
  // capped at ±8° so every chip stays easy to read. Re-rolled every mount;
  // null for the first frame so SSR stays deterministic.
  const [roll, setRoll] = useState<{
    delays: number[];
    rots: string[];
  } | null>(null);
  useEffect(() => {
    // Rolls land on the next animation frame (chips stay hidden until then).
    // setState lives in the rAF callback, not the effect body.
    const raf = requestAnimationFrame(() => {
      const order = CHIPS.map((_, i) => i);
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      const delays = new Array<number>(CHIPS.length).fill(0);
      let t = 0;
      order.forEach((chipIdx, k) => {
        delays[chipIdx] = Math.round(t);
        if (k < order.length - 1) t += DROP_MS + 40 + Math.random() * 120;
      });
      // Tilt: magnitude random 4–7° per chip (scatter + readable text), but
      // the SIGN is shared per column (columns fan opposite each other).
      // Same-sign neighbours shear the same way, so their tilted ends move
      // together: worst relative edge shift (w/2)(sin7°−sin4°) ≈ 6.5px —
      // inside the 12px column gap, so chips can never overlap.
      const signL = Math.random() < 0.5 ? 1 : -1;
      const rots = CHIPS.map((c) => {
        const m = 4 + Math.random() * 3;
        const s = c.side === "l" ? signL : -signL;
        return `${(s * m).toFixed(1)}deg`;
      });
      setRoll({ delays, rots });
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  const chip = (c: (typeof CHIPS)[number], i: number) => (
    <span
      key={i}
      className="flex h-10 w-full items-center truncate rounded-md border border-border bg-card px-3 font-mono text-[10px] text-muted-foreground"
      style={
        {
          "--fr": roll ? roll.rots[i] : c.rot,
          // Whisker pivot: the root sits at the edge nearest the logo, so the
          // fan opens outward without the inner corners colliding.
          transformOrigin: c.side === "l" ? "100% 50%" : "0% 50%",
          visibility: roll ? undefined : "hidden",
          animation: roll
            ? `mi-drop ${DROP_MS}ms ease ${roll.delays[i]}ms both`
            : undefined,
        } as CSSProperties
      }
    >
      {c.text}
    </span>
  );

  return (
    <div className="grid w-full max-w-xl grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
      {/* Left column — recedes once the logo has been revealed.
          min-w-0 lets the 1fr track shrink below the chips' nowrap
          min-content so the center track keeps its max-content width. */}
      <div
        className="flex min-w-0 flex-col gap-3"
        aria-hidden
        style={{ animation: "mi-chips-dim 500ms ease 5600ms both" }}
      >
        {CHIPS.map((c, gi) => (c.side === "l" ? chip(c, gi) : null))}
      </div>

      {/* Center: the logo is revealed at the end — spring pop + impact ring,
          then it keeps breathing so the focal point stays alive */}
      <div className="flex flex-col items-center gap-2">
        <span className="relative flex items-center justify-center">
          <span
            className="absolute h-20 w-20 rounded-full border border-primary/50"
            style={{ animation: "mi-ring-out 900ms ease-out 5300ms both" }}
          />
          <span
            className="flex h-14 w-14 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-[0_8px_28px_rgba(143,123,247,0.35)]"
            style={{
              animation:
                "mi-pop 600ms var(--ease-spring) 5200ms both, mi-glow 2400ms ease-in-out 5900ms infinite",
            }}
          >
            <RocketLaunchIcon className="h-6 w-6" weight="fill" aria-hidden />
          </span>
        </span>
        <span
          className="whitespace-nowrap text-center font-mono text-[11px] text-muted-foreground"
          style={{ animation: "mi-fade 500ms ease 5600ms both" }}
        >
          one home for the work
        </span>
      </div>

      {/* Right column (min-w-0 as left — see note above) */}
      <div
        className="flex min-w-0 flex-col gap-3"
        aria-hidden
        style={{ animation: "mi-chips-dim 500ms ease 5600ms both" }}
      >
        {CHIPS.map((c, gi) => (c.side === "r" ? chip(c, gi) : null))}
      </div>
    </div>
  );
}

// ─── Scene 2 — the board, work moves (show the capability) ───────────────────
// Real list semantics, not just a floating card:
//   · hero leaves To Do  → To Do's second card RISES (fade up) into the gap
//   · hero approaches WIP → WIP's existing card SLIDES DOWN to make room
//   · hero lands          → impact ring + counter tick + spotlight dim
// The same logic repeats In Progress → Done.

function SceneBoard() {
  // 0 = To Do, 1 = In Progress, 2 = Done — drives card travel geometry.
  const [stage, setStage] = useState(0);
  // Travel end: the hero starts shrinking into the column slot (settle).
  const [arrived, setArrived] = useState(0);
  // Settle complete: ONLY then does the status change + pop effect fire —
  // move and settle first, record the move second.
  const [landed, setLanded] = useState(0);
  const [anticipating, setAnticipating] = useState(false);
  const [dimmed, setDimmed] = useState(false);

  // ONE mount-once effect with ABSOLUTE scene times. Timers must not live in
  // a stage-keyed effect: its cleanup cancels pending beats when the stage
  // changes mid-window (killing the spotlight windows), and stage-relative
  // delays would drift (move #2 would fire ~1.2s late). Every beat below is
  // the absolute time from the beat sheet in CHOREOGRAPHY.md.
  useEffect(() => {
    const timers: number[] = [
      // Move #1: anticipate → depart; To Do's card rises; WIP's slide-down
      // (750ms delay) makes room at the landing settle, together with the
      // status flip — the column responds as one gesture.
      window.setTimeout(() => setAnticipating(true), 1100),
      window.setTimeout(() => {
        setAnticipating(false);
        setStage(1);
      }, 1230),
      // Move #1, phase 1: arrive at +700ms → hero shrinks into the slot.
      window.setTimeout(() => setArrived(1), 1930),
      // Move #1, phase 2: settle done (+350ms) → status change + pop together.
      window.setTimeout(() => setLanded(1), 2280),
      // Spotlight window #1
      window.setTimeout(() => setDimmed(true), 1880),
      window.setTimeout(() => setDimmed(false), 3000),
      // Move #2: anticipate → depart; WIP rises; Done's cards slide down at
      // the landing settle (750ms delay), together with the status flip.
      window.setTimeout(() => setAnticipating(true), 3600),
      window.setTimeout(() => {
        setAnticipating(false);
        setStage(2);
      }, 3730),
      window.setTimeout(() => setArrived(2), 4430),
      window.setTimeout(() => setLanded(2), 4780),
      // Spotlight window #2
      window.setTimeout(() => setDimmed(true), 4400),
      window.setTimeout(() => setDimmed(false), 5800),
    ];
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);

  const heroStatus = ["TO DO", "IN PROGRESS", "DONE"][landed];
  // Exact slot geometry, shared by hero + landing ring. The column grid is
  // 3 cols / 12px gap inside p-2 columns with a 20px header + 8px margins,
  // so a slot's left edge = col*(colW+12)+8 and its width = colW-16.
  const colW = "calc((100% - 24px) / 3)";
  const heroLeft = `calc(${stage} * (${colW} + 12px) + 8px)`;
  const heroWidth = `calc(${colW} - 16px)`;
  // Counters tick on arrival (landed), not departure — the number is the
  // *result* of the move, so it pops once the card has entered and the
  // column's reflow has settled.
  const doneCount = landed === 2 ? 5 : 4;
  const todoCount = landed >= 1 ? 1 : 2;
  const wipCount = landed >= 1 ? 2 : 1;

  return (
    <div className="w-full max-w-2xl">
      <Panel
        label="opgrad.dev/project/DEMO/board"
        right={
          <span className="flex -space-x-1.5" aria-hidden>
            {["AL", "MK", "SR"].map((i) => (
              <span
                key={i}
                className="flex h-5 w-5 items-center justify-center rounded-full border border-background bg-muted text-[9px] font-medium text-muted-foreground"
              >
                {i}
              </span>
            ))}
          </span>
        }
      >
        <div className="p-4" aria-hidden>
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-medium text-foreground">Sprint 12 · Board</p>
            <span
              key={doneCount}
              className="font-mono text-[10px] text-muted-foreground"
              style={{ animation: "mi-pop 350ms var(--ease-spring) both" }}
            >
              {doneCount} of 12 done
            </span>
          </div>
          <div className="relative grid grid-cols-3 gap-3">
            {(
              [
                { name: "To Do", dot: "bg-muted-foreground", count: todoCount },
                { name: "In Progress", dot: "bg-warning", count: wipCount },
                { name: "Done", dot: "bg-success", count: doneCount },
              ] as const
            ).map((col, i) => (
              <div
                key={col.name}
                className={`reveal rounded-lg border border-border bg-card p-2 transition-opacity duration-500 ${
                  dimmed && i !== stage ? "opacity-30" : "opacity-100"
                }`}
                style={reveal(i)}
              >
                <div className="mb-2 flex h-5 items-center gap-1.5 px-1">
                  <span className={`h-1.5 w-1.5 rounded-full ${col.dot}`} />
                  <span className="text-[10px] font-medium text-foreground">{col.name}</span>
                  <span
                    key={col.count}
                    className="ml-auto font-mono text-[9px] text-muted-foreground"
                    style={{ animation: "mi-pop 300ms var(--ease-spring) both" }}
                  >
                    {col.count}
                  </span>
                </div>
                <div className="space-y-2">
                  {/* Column contents follow list semantics around the hero
                      overlay (fixed 84px slot, 8px gap): a spacer reserves
                      the hero's slot; neighbours rise/slide around it. */}
                  {i === 0 && (
                    <>
                      {stage === 0 && <div className="h-[72px]" aria-hidden />}
                      <MiniCard
                        key={`todo-21-${stage >= 1}`}
                        id="DEMO-21"
                        title="Rate-limit auth"
                        type="Task"
                        who="MK"
                        enter={stage >= 1 ? "rise" : undefined}
                      />
                    </>
                  )}
                  {i === 1 && (
                    <>
                      {stage === 1 && <div className="h-[72px]" aria-hidden />}
                      <MiniCard
                        key={`wip-15-${stage}`}
                        id="DEMO-15"
                        title="Sprint burndown chart"
                        type="Story"
                        who="SR"
                        enter={stage === 1 ? "slide-down" : stage === 2 ? "rise" : undefined}
                      />
                    </>
                  )}
                  {i === 2 && (
                    <>
                      {stage === 2 && <div className="h-[72px]" aria-hidden />}
                      <MiniCard
                        key={`done-9-${stage === 2}`}
                        id="DEMO-9"
                        title="Issue sub-tasks"
                        type="Story"
                        who="AL"
                        enter={stage === 2 ? "slide-down" : undefined}
                      />
                      <MiniCard
                        key={`done-11-${stage === 2}`}
                        id="DEMO-11"
                        title="Repository links"
                        type="Task"
                        who="MK"
                        enter={stage === 2 ? "slide-down" : undefined}
                      />
                    </>
                  )}
                </div>
              </div>
            ))}

            {/* Landing impact ring — fires ~700ms after each travel starts;
                same slot geometry as the hero so the "thud" hugs the card */}
            {/* Impact ring fires WITH the status change (phase 2) — the pop
                effect that records the completed move */}
            {landed > 0 && (
              <span
                key={`ring-${landed}`}
                className="pointer-events-none absolute top-[36px] h-[72px] rounded-md border-2 border-primary/60"
                style={{
                  left: heroLeft,
                  width: heroWidth,
                  animation: "mi-ring-out 650ms ease-out both",
                }}
              />
            )}

            {/* Traveling hero card: anticipate → momentum → spring landing.
                Same fixed slot geometry as column cards (72px tall, exact
                column x/width via calc) so it aligns before the first move
                and after the last landing. */}
            <div
              className="pointer-events-none absolute top-[36px] h-[72px] rounded-md border border-border bg-background p-2.5"
              style={{
                left: heroLeft,
                width: heroWidth,
                transform: anticipating ? "translateX(-6%)" : "none",
                boxShadow: dimmed
                  ? "0 12px 32px rgba(0,0,0,0.65)"
                  : "0 6px 20px rgba(0,0,0,0.45)",
                transition:
                  "left 700ms var(--ease-spring), transform 130ms ease-in, box-shadow 300ms ease",
              }}
            >
              {/* Scale layer: lifts to 1.06 in flight, then SHRINKS into the
                  column slot when travel ends (phase 1). The status change
                  and pop only fire after this settle completes (phase 2). */}
              <div
                className="flex h-full flex-col justify-between"
                style={{
                  transform: stage !== arrived ? "scale(1.06)" : "scale(1)",
                  transition: "transform 350ms var(--ease-spring)",
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] text-muted-foreground">DEMO-14</span>
                  <StatusPill status={heroStatus} pop />
                </div>
                <p className="truncate text-[11px] text-foreground">
                  Kanban drag-and-drop
                </p>
                <div className="flex items-center justify-between">
                  <span className="rounded bg-muted px-1.5 py-0.5 text-[9px] text-muted-foreground">
                    Story
                  </span>
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-muted text-[8px] font-medium text-muted-foreground">
                    AL
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Panel>
    </div>
  );
}

/** Card slot in a column — same 72px height and inner layout as the hero
 *  card so every sibling lines up with it. `enter` picks the list-physics
 *  animation: rise = moved up into a vacated slot (fade up); slide-down =
 *  pushed down to make room, starting at departure (no delay) so the column
 *  opens before the card arrives. Keys change per transition so the
 *  animation re-triggers on every stage change. */
function MiniCard({
  id,
  title,
  type,
  who,
  enter,
}: {
  id: string;
  title: string;
  type: string;
  who: string;
  enter?: "rise" | "slide-down";
}) {
  const animation =
    enter === "rise"
      ? "mi-rise 420ms var(--ease-out-expo) both"
      : enter === "slide-down"
        ? "mi-slide-down 450ms var(--ease-momentum) both"
        : "mi-pop 450ms var(--ease-spring) both";
  return (
    <div
      className="flex h-[72px] flex-col justify-between rounded-md border border-border bg-background p-2.5"
      style={{ animation }}
    >
      <span className="font-mono text-[9px] text-muted-foreground">{id}</span>
      <p className="truncate text-[11px] text-foreground">{title}</p>
      <div className="flex items-center justify-between">
        <span className="rounded bg-muted px-1.5 py-0.5 text-[9px] text-muted-foreground">
          {type}
        </span>
        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-muted text-[8px] font-medium text-muted-foreground">
          {who}
        </span>
      </div>
    </div>
  );
}

// ─── Scene 3 — burndown (show the result forming) ────────────────────────────
// Bars settle in with spring; the violet actual-line draws with a glowing
// trace dot riding it — a moving point of light is the strongest anchor.

const BURNDOWN = [100, 96, 83, 75, 58, 50, 42, 25, 17, 8];
const ACTUAL_PATH =
  "M15 6 L45 9.5 L75 20.6 L105 27.4 L135 42.2 L165 49.4 L195 56.5 L225 71.2 L255 78.3 L285 86.2";

function SceneSprint() {
  return (
    <div className="w-full max-w-xl">
      <Panel
        label="sprint-12 · burndown"
        right={
          <span className="font-mono text-[10px] text-muted-foreground">6 days left</span>
        }
      >
        <div className="p-5" aria-hidden>
          <div className="relative">
            {/* Bars grow bottom-up, spring-settling into place */}
            <div className="flex h-32 items-end gap-1.5 border-b border-l border-border pb-0 pl-2">
              {BURNDOWN.map((h, i) => (
                <div
                  key={i}
                  className={`flex-1 origin-bottom rounded-t-sm ${
                    i === 5 ? "bg-primary" : "bg-muted-foreground/25"
                  }`}
                  style={{
                    height: `${Math.max(h, 4)}%`,
                    animation: `mi-grow-bar 700ms var(--ease-spring) ${300 + i * 220}ms both`,
                  }}
                />
              ))}
            </div>
            {/* Ideal (promise) + actual (performance) lines */}
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full pl-2"
              viewBox="0 0 300 100"
              preserveAspectRatio="none"
            >
              <path
                d="M15 6 L285 86"
                stroke="hsl(218 11% 63% / 0.5)"
                strokeWidth="1.5"
                strokeDasharray="0.02 0.018"
                fill="none"
                pathLength={1}
                style={{ animation: "mi-fade 800ms ease 400ms both" }}
              />
              <path
                d={ACTUAL_PATH}
                stroke="hsl(249 89% 71%)"
                strokeWidth="2"
                fill="none"
                strokeDasharray={1}
                pathLength={1}
                style={{ animation: "mi-draw 2400ms ease-out 2600ms both" }}
              />
              {/* Focus anchor riding the actual line */}
              <circle
                r="3.5"
                fill="hsl(249 89% 71%)"
                style={
                  {
                    offsetPath: `path('${ACTUAL_PATH}')`,
                    offsetRotate: "0deg",
                    animation: "mi-trace 2400ms ease-out 2600ms both",
                  } as CSSProperties
                }
              />
            </svg>
          </div>
          <div className="mt-2 flex justify-between font-mono text-[9px] text-muted-foreground">
            <span>day 1</span>
            <span className="inline-flex items-center gap-1.5 text-primary">
              <span className="relative flex h-1.5 w-1.5" aria-hidden>
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-primary" />
              </span>
              day 6 · today
            </span>
            <span>day 10</span>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" /> actual
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-3 border-t border-dashed border-muted-foreground/60" /> ideal
            </span>
            <span
              className="ml-auto font-mono text-[10px] text-success"
              style={{ animation: "mi-fade 600ms ease 5500ms both" }}
            >
              on track for scope freeze
            </span>
          </div>
        </div>
      </Panel>
    </div>
  );
}

// ─── Scene 4 — releases (show the payoff) ────────────────────────────────────
// Long linear fill builds suspense; the pill flip is the single event;
// everything else dims so the shipped row owns the frame.

function SceneRelease() {
  const [generated, setGenerated] = useState(false);
  const [shipped, setShipped] = useState(false);
  const [receded, setReceded] = useState(false);
  useEffect(() => {
    // Causal chain, in order: bar completes at 4.4s (release content done) →
    // changelog generates 4.7s (the artifact of the finished work) → pill
    // flips SHIPPED 5.4s (the status confirmation, resolution last) →
    // historical rows recede 5.9s (spotlight).
    const a = window.setTimeout(() => setGenerated(true), 4700);
    const b = window.setTimeout(() => setShipped(true), 5400);
    const c = window.setTimeout(() => setReceded(true), 5900);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
      window.clearTimeout(c);
    };
  }, []);

  return (
    <div className="w-full max-w-xl">
      <Panel label="releases" right={<span className="font-mono text-[10px] text-muted-foreground">3 total</span>}>
        <div aria-hidden>
          {[
            {
              version: "v1.2.0",
              name: "Winter release",
              status: shipped ? "SHIPPED" : "IN PROGRESS",
              meta: shipped ? "shipped just now" : "target Jan 15",
              // Mount the fill bar at scene start so mi-fill runs 0.6–4.4s —
              // completion BEFORE changelog (4.7s) and flip (5.4s). Gating it
              // on `shipped` made the fill play after the flip instead.
              progress: true,
            },
            { version: "v1.1.0", name: "Holiday polish", status: "SHIPPED", meta: "shipped Dec 2", progress: null },
            { version: "v1.0.0", name: "First stable", status: "SHIPPED", meta: "shipped Nov 10", progress: null },
          ].map((r, i) => (
            <div
              key={r.version}
              className={`reveal flex items-center gap-3 border-b border-border/60 px-4 py-3 transition-opacity duration-700 last:border-b-0 ${
                shippingFocus(r, i, receded)
              }`}
              style={reveal(i)}
            >
              <span className="w-14 shrink-0 font-mono text-[11px] text-foreground">{r.version}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-foreground">{r.name}</p>
                <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">{r.meta}</p>
                {r.progress !== null ? (
                  <div className="mt-1.5 h-1 w-full max-w-40 rounded-full bg-muted">
                    <div
                      className="h-1 rounded-full bg-success"
                      style={
                        {
                          "--w": "100%",
                          animation: "mi-fill 3800ms var(--ease-momentum) 600ms both",
                        } as CSSProperties
                      }
                    />
                  </div>
                ) : (
                  <div className="mt-1.5 h-1 w-full max-w-40 rounded-full bg-success/60" />
                )}
              </div>
              <StatusPill status={r.status} pop={i === 0} />
            </div>
          ))}
          {generated && (
            <div
              className="flex items-center gap-2 px-4 py-2.5 text-[11px] text-success"
              style={{ animation: "mi-pop 450ms var(--ease-spring) both" }}
            >
              <CheckIcon className="h-3.5 w-3.5" weight="bold" aria-hidden />
              Changelog ready — 14 issues, human-readable
            </div>
          )}
        </div>
      </Panel>
    </div>
  );
}

/** Spotlight rule: once the past rows recede, the shipped row stays lit. */
function shippingFocus(row: { version: string }, index: number, receded: boolean) {
  if (!receded) return index === 0 ? "ring-1 ring-primary/30" : "";
  return index === 0 ? "ring-1 ring-success/40 opacity-100" : "opacity-40";
}

// ─── Scene 5 — outcomes (prove it) ───────────────────────────────────────────
// Numbers count up (the delta is the story); each card's border pulses as its
// number lands — sequential emphasis, one proof at a time.

function SceneOutcomes() {
  const stats = [
    { label: "Cycle time", node: <CountUp from={0} to={38} prefix="−" suffix="%" delay={600} />, tone: "text-success" },
    { label: "Sprints on time", node: <CountUp from={68} to={96} suffix="%" delay={1100} />, tone: "text-primary" },
    { label: "Stale tickets", node: <CountUp from={14} to={0} delay={1600} />, tone: "text-foreground" },
  ];
  return (
    <div className="grid w-full max-w-xl gap-4 sm:grid-cols-3">
      {stats.map((s, i) => (
        <div
          key={s.label}
          className="rounded-xl border border-border bg-card p-5 text-center"
          style={{
            animation: `fade-up 600ms var(--ease-out-expo) ${i * 120}ms both, mi-border-pulse 1500ms ease-out ${1000 + i * 1700}ms both`,
          }}
        >
          <p className={`font-mono text-3xl font-semibold ${s.tone}`}>{s.node}</p>
          <p className="mt-2 text-[11px] text-muted-foreground">{s.label}</p>
        </div>
      ))}
      <p
        className="col-span-full text-center font-mono text-[11px] text-muted-foreground"
        style={{ animation: "mi-fade 600ms ease 5500ms both" }}
      >
        demo metrics · your numbers will be better
      </p>
    </div>
  );
}

// ─── Scene 6 — CTA (convert attention) ───────────────────────────────────────
// Terminal scene. The only infinite motion is the primary button's breath —
// the eye parks on the next physical action.

function SceneCta({ onReplay }: { onReplay: () => void }) {
  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <span
        className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-[0_10px_36px_rgba(143,123,247,0.4)]"
        style={{ animation: "mi-pop 600ms var(--ease-spring) both" }}
      >
        <RocketLaunchIcon className="h-7 w-7" weight="fill" aria-hidden />
      </span>
      <div className="reveal" style={reveal(2)}>
        <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground">
          opgrad · open source
        </p>
        <p className="mt-2 max-w-md text-balance font-serif text-2xl font-medium text-foreground">
          Issues, sprints, boards, and releases — in one fast, self-hosted tool.
        </p>
      </div>
      <div className="reveal flex flex-col items-center gap-3 sm:flex-row" style={reveal(4)}>
        <Link
          href={GITHUB_URL}
          className="inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-[background-color,transform] hover:bg-primary-hover active:scale-[0.98]"
          style={{ animation: "mi-glow 2.4s ease-in-out 800ms infinite" }}
        >
          Create your workspace
          <ArrowRightIcon className="h-4 w-4" aria-hidden />
        </Link>
        <button
          type="button"
          onClick={onReplay}
          className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-muted-foreground/40 hover:bg-muted"
        >
          <PlayIcon className="h-4 w-4" aria-hidden />
          Watch again
        </button>
      </div>
      <p
        className="reveal font-mono text-[10px] text-muted-foreground"
        style={reveal(6)}
      >
        AGPL licensed · docker-ready · no per-seat pricing
      </p>
    </div>
  );
}

// ─── Player ──────────────────────────────────────────────────────────────────

export function MotionIntro({
  embedded = false,
  cinematic = false,
}: {
  embedded?: boolean;
  cinematic?: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [runId, setRunId] = useState(0);

  // Remaining-time bookkeeping. remainingRef holds the ms left in the
  // current scene. It is only decremented explicitly on pause, and reset on
  // advance / jump / replay — effect cleanup NEVER subtracts. (The old
  // cleanup subtracted on every index change, so a natural advance ate the
  // next scene's budget: scene 2 ran 8500−7000=1500ms and cut out
  // mid-animation.)
  const remainingRef = useRef(SCENES[0].duration);
  const startedAtRef = useRef(0);

  useEffect(() => {
    if (!playing) return;
    if (!SCENES[index].duration) return;
    startedAtRef.current = Date.now();
    const t = window.setTimeout(() => {
      remainingRef.current = SCENES[Math.min(index + 1, SCENES.length - 1)].duration;
      setIndex((i) => Math.min(i + 1, SCENES.length - 1));
    }, remainingRef.current);
    return () => window.clearTimeout(t);
  }, [index, playing, runId]);

  // Pause freezes the clock; resume continues with whatever is left.
  const pause = useCallback(() => {
    remainingRef.current = Math.max(
      remainingRef.current - (Date.now() - startedAtRef.current),
      0,
    );
    setPlaying(false);
  }, []);

  const resume = useCallback(() => setPlaying(true), []);

  // Reset remaining time whenever we jump scenes manually.
  const goTo = useCallback((i: number) => {
    remainingRef.current = SCENES[i].duration;
    setIndex(i);
  }, []);

  const replay = useCallback(() => {
    remainingRef.current = SCENES[0].duration;
    setRunId((r) => r + 1);
    setIndex(0);
    setPlaying(true);
  }, []);

  const scene = SCENES[index];
  const isLast = index === SCENES.length - 1;
  // Cinematic (landing-page) mode: no chrome, no controls, transparent root
  // and an edge-dissolved backdrop so the story plays as part of the page.
  const standalone = !embedded && !cinematic;

  return (
    <div
      className={`mi flex flex-col ${
        cinematic
          ? "h-[560px] bg-transparent"
          : embedded
            ? "h-[560px] bg-background"
            : "min-h-screen bg-background"
      }`}
    >
      {/* Top bar — hidden in the landing-page embed (the site nav already
          provides branding and an exit) */}
      {standalone && (
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between px-4 pt-6 sm:px-6">
          <Link href="/" className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <RocketLaunchIcon className="h-4 w-4" weight="fill" aria-hidden />
            Opgrad
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:text-foreground"
          >
            Skip intro
            <XIcon className="h-3 w-3" aria-hidden />
          </Link>
        </div>
      )}

      {/* Stage — subtle grid + violet vignette keeps the frame alive without
          competing with the hero element. Cinematic mode masks the backdrop
          at the edges so it dissolves into the page background. */}
      <div
        className={`mi-backdrop flex flex-1 flex-col items-center justify-center px-4 py-10 sm:px-6 ${
          cinematic ? "mi-backdrop-blend" : ""
        }`}
      >
        <div
          key={`${runId}-${scene.id}`}
          className="flex w-full flex-col items-center"
          style={{ animation: "mi-scene-in 900ms var(--ease-out-expo) both" }}
        >
          <p
            className="mb-6 font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground"
            style={{ animation: "mi-fade 600ms ease 200ms both" }}
          >
            {scene.label}
          </p>

          {scene.id === "scatter" && <SceneScatter />}
          {scene.id === "board" && <SceneBoard />}
          {scene.id === "sprint" && <SceneSprint />}
          {scene.id === "release" && <SceneRelease />}
          {scene.id === "outcomes" && <SceneOutcomes />}
          {scene.id === "cta" && <SceneCta onReplay={replay} />}

          {/* Caption — beats are explicit per scene (headingAt/outcomeAt):
              the heading frames the scene early, the outcome chip lands on
              the scene's final beat and names what the eye just watched */}
          <div className="mt-10 max-w-xl text-center">
            <h2
              className="text-balance font-serif text-2xl font-medium tracking-[-0.02em] text-foreground sm:text-3xl"
              style={{
                animation: `fade-up 600ms var(--ease-out-expo) ${scene.headingAt}ms both`,
              }}
            >
              {scene.heading}
            </h2>
            <p
              className="mt-3 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-[13px] text-muted-foreground"
              style={{
                animation: `fade-up 600ms var(--ease-out-expo) ${scene.outcomeAt}ms both`,
              }}
            >
              <CheckIcon className="h-3.5 w-3.5 shrink-0 text-success" weight="bold" aria-hidden />
              {scene.outcome}
            </p>
          </div>
        </div>
      </div>

      {/* Controls — cinematic mode tells the story with nothing else on
          screen: no segments, no pause, no counter */}
      {!cinematic && (
      <div className="border-t border-border bg-card">
        <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-3 px-4 py-4 sm:px-6">
          {/* Segments */}
          <div className="flex w-full gap-1.5" role="tablist" aria-label="Intro scenes">
            {SCENES.map((s, i) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`Scene ${i + 1}: ${s.heading}`}
                onClick={() => goTo(i)}
                className="group h-4 flex-1 py-1.5"
              >
                <span
                  className={`block h-1 rounded-full transition-colors ${
                    i < index
                      ? "bg-muted-foreground/50 group-hover:bg-muted-foreground"
                      : i === index
                        ? "bg-primary/70 mi-segment-active"
                        : "bg-muted group-hover:bg-muted-foreground/40"
                  }`}
                />
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {!isLast && (
              <button
                type="button"
                onClick={playing ? pause : resume}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:text-foreground"
                aria-label={playing ? "Pause intro" : "Play intro"}
              >
                {playing ? (
                  <PauseIcon className="h-3 w-3" weight="fill" aria-hidden />
                ) : (
                  <PlayIcon className="h-3 w-3" weight="fill" aria-hidden />
                )}
                {playing ? "Pause" : "Play"}
              </button>
            )}
            <button
              type="button"
              onClick={replay}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:text-foreground"
              aria-label="Replay intro"
            >
              <PlayIcon className="h-3 w-3" weight="fill" aria-hidden />
              Replay
            </button>
            <span className="font-mono text-[11px] text-muted-foreground">
              {String(index + 1).padStart(2, "0")} / {String(SCENES.length).padStart(2, "0")}
            </span>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}