# Opgrad Motion Intro — Choreography Spec

Companion to `NARRATIVE.md` (the story). This document is the **move-by-move
plan**: every animation, its timing, easing, and the physics/attention
reasoning behind it. The implementation lives in
`src/components/motion-intro.tsx` + the `.mi` blocks in `src/app/globals.css`.

---

## 1. Motion system (the rules everything obeys)

### 1.1 Easing tokens = physics models

| Token | Curve | Physics it represents | Used for |
|---|---|---|---|
| `--ease-out-expo` | `cubic-bezier(0.16, 1, 0.3, 1)` | Object arrives with momentum and friction decelerates it hard, then settles. No bounce. | Entrances, panels, lines drawing, scene transitions |
| `--ease-spring` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | Slight overshoot (~5%) then settle — like a physical object landing and rocking once. | Arrivals: card landing, pills flipping, stat numbers |
| `--ease-momentum` | `cubic-bezier(0.65, 0, 0.35, 1)` | Accelerate, cruise, decelerate — mass in motion. | Travel between board columns, progress bars filling |

Rule: **things that enter decelerate (expo-out); things that arrive land
(spring); things that travel have mass (momentum).** Nothing moves
linearly except progress indicators, where linearity reads as "measured".

### 1.2 Duration constants

- Micro feedback (hover, pill flip): **150–250ms**
- Element entrance/settle: **500–800ms**
- Travel (card between columns): **700ms** + 120ms anticipation
- Camera / scene transition: **900ms**
- Line draws: **1.8–2.4s** (long enough to read as "working", short enough to not bore)

### 1.3 Attention rules (how the eye is guided)

1. **Peripheral capture opens the scene.** Scene 1's fragments fly in from
   *outside the frame edges* — peripheral motion detection is our fastest
   reflex, so chaos literally arrives at the edge of vision first.
2. **One hero at a time.** Exactly one element per scene carries the
   bright ink + motion; everything else is muted gray. The eye follows
   motion, so the hero is always the only thing moving brightly.
3. **Spotlight via dimming.** After each hero move lands, non-focus
   elements drop to ~30–40% opacity for ~1s, then restore. This is the
   cinematic "glance" rhythm: move → land → *look here* → move on.
4. **Impact rings.** Every landing emits one expanding ring (stroke-only,
   fades as it grows) — a visual "thud" that marks the moment without sound.
5. **Sequential emphasis.** Lists reveal top-to-bottom at 120ms stagger
   (below the ~200ms threshold where items stop reading as "simultaneous"
   and start reading as "a sequence being explained").
6. **Captions are beat-locked.** Every scene carries explicit
   `headingAt` / `outcomeAt` timings: the heading frames the scene at
   ~0.3s, and the outcome chip lands on the scene's *final beat* — so the
   words name what the eye just watched instead of preceding it, and no
   caption ever floats during dead air.
7. **Terminal scene holds.** The CTA scene never auto-advances; the only
   infinite motion is a soft glow pulse on the primary button — one
   breathing element to keep the eye parked on the action.

### 1.4 Camera

Each scene enters with `mi-scene-in`: scale 1.02 → 1 + 14px rise + fade,
900ms expo-out. This reads as a camera settling after a cut — continuity
between scenes without an actual crossfade engine.

---

## 2. Beat sheet

Times are relative to scene start. **Rule: slide duration ≥ the scene's
last animation end + 2s** — every beat (including caption entrances)
fully lands before the cut, so cross-fades never interrupt running motion
and no outcome chip is clipped: S1 8.2s · S2 8.5s · S3 8.8s · S4 8.6s ·
S5 8.8s · S6 ∞ (terminal). Total ≈ 42.9s + CTA hold.

The player enforces the same budget at runtime: each slide's timer runs
its full remaining time; the remaining time is decremented **only on an
explicit pause** and reset on advance / segment jump / replay — effect
cleanup never subtracts, so an advance can never eat the next slide's
budget (a slide cutting out mid-animation is a player bug, not a beat
bug).

### Scene 1 — The scatter (0:00–0:08.2) — *grab attention*

**Leveled columns with a cat-whisker fan:** six equal chips in two tidy
flanking columns on a **12px rhythm** (double the base 6px step); each chip tilts slightly
outward pivoting at the edge nearest the logo — the whisker root. Tilt
magnitude is random 4–7° per chip (readable text) but the sign is shared
per column, so neighbouring tilted ends shear together and can never
collide inside the 12px gap.
Chips **drop in from above with gravity and land with an impact** —
squash on contact, spring rebound, settle — **one at a time in random
order**: the next chip only falls once the previous one has fully settled.
The center stays empty while the chaos rains down; **the logo is revealed
at the end** (spring pop + impact ring), then the columns recede so the
spotlight lands on it.

| t | Move | Easing / physics | Attention role |
|---|---|---|---|
| 0.0s | Scene enters (camera settle); center stays empty | expo-out 900ms | the absence at the center is the tension the chips orbit |
| 0.0–5.0s | 6 chips **drop from above** (−180px) with gravity acceleration, **sequentially in random order**: each chip falls only once the previous one has settled (700ms drop + 40–160ms random gap, re-rolled every mount — no linear stagger); each lands with an **impact**: scaleY 0.86 squash on contact → −5px rebound → settle; whisker tilt held through the fall — **magnitude random 4–7° per chip
    (readable), sign shared per column so chips can never overlap** | gravity cubic-bezier(0.45,0,0.9,0.4) into a spring rebound | falling mass + squash = weight; one-at-a-time thuds in random order keep peripheral motion alive and make every replay feel like fresh scatter |
| 5.2s | **Logo revealed at center** | spring pop 600ms (overshoot = "arrival") | single bright element at the exact center — the reveal the whole scene builds toward |
| 5.3s | Impact ring expands behind the logo | ring-out 900ms, scale 0.4→1.6, fade | marks the moment of reveal |
| 5.6s | "one home for the work" label fades in; both chip columns recede to 40% | fade 500ms | names the anchor; spotlight rule — everything else recedes |
| 5.9s→ | Logo breathes (soft glow loop, 2.4s) | mi-glow, infinite | keeps the focal point alive into the cut |
| 5.4s | Outcome chip | fade-up 600ms | names the promise on the final beat |

**Reasoning:** the scene must *feel* like overload in <2s, then offer
relief. The relief is a reveal: the empty center the scattered work orbits
finally gets its anchor — the logo — and the moment it lands, everything
else recedes. Contrast does the storytelling.

### Scene 2 — Work moves (0:08.2–0:16.7) — *show the capability*

Real **list semantics**, not a floating card: columns behave like the
product's kanban — when the hero leaves a slot, the card below rises into
it; when it approaches a column, that column's existing cards slide down
to make room. Hero slot is fixed at **72px card + 8px gap**, and the hero
/ landing ring share the columns' exact slot geometry via `calc`
(left = col×(colW+12px)+8px, width = colW−16px, top = 36px), so the
moving card aligns with its siblings before the first move and after the
last landing.

| t | Move | Easing / physics | Attention role |
|---|---|---|---|
| 0.1–0.5s | Board panel + 3 columns fade up, staggered 80ms | expo-out | sequential emphasis: read order L→R |
| 0.2s | Hero card DEMO-14 in To Do slot 1; DEMO-21 visible in slot 2 | static | baseline: two real tasks, hero not yet special |
| 1.1s | **Anticipation**: hero pulls back ~6% against travel direction | 130ms ease-in | physics: real movement starts with a counter-motion; cue that something is about to happen |
| 1.23s | Hero departs To Do → travels to In Progress | momentum 700ms spring; scale 1→1.05 + shadow lift mid-flight | the only bright moving object |
| 1.23s | **Simultaneously**: To Do's DEMO-21 rises into the vacated slot | mi-rise 420ms expo-out (fade up from below) | the list *reacts* — absence has a physical consequence |
| 1.23s | **Simultaneously**: WIP's DEMO-15 slides down to make room (no delay) | mi-slide-down 450ms momentum | the column opens before the card arrives — cause precedes effect |
| 1.93s | Hero arrives → **shrinks into the column slot** (scale 1.06→1, 350ms spring) | spring settle | phase 1: move and settle in place — no status noise yet |
| 2.28s | **Settled** → status change + pop effect in one frame: pill flips TO DO → IN PROGRESS with spring pop + counter 1→2 pops + impact ring fires | mi-pop 350ms; ring-out 650ms | phase 2: the record of the move lands only once the card is home — confirmation, not interruption |
| 1.88–3.0s | Spotlight window: non-focus columns dim to 30%, then restore | fade 500ms | cinematic glance rhythm: move → land → look here → move on |
| 3.6s | Anticipation #2 → 3.73s hero departs WIP → Done | same physics as travel #1 | repetition with confidence — pattern established |
| 3.73s | WIP's DEMO-15 rises back into slot 1 (hero left) | mi-rise 420ms | list keeps reacting |
| 3.73s | **Simultaneously**: Done's DEMO-9 + DEMO-11 slide down to make room (no delay) | mi-slide-down 450ms | column opens before arrival |
| 4.43s | Hero arrives → shrinks into the Done slot (350ms spring) | spring settle | phase 1: settle in place first |
| 4.78s | **Settled** → pill flips IN PROGRESS → DONE with pop + "Done 4→5 of 12" pops + ring fires | mi-pop 350ms; ring-out 650ms | phase 2: outcome beat — status records the completed move |
| 4.4–5.8s | Spotlight window #2, then restore | fade | lets the result sit |
| 5.9s | Outcome chip | fade-up | names the capability on the final beat |

**Reasoning:** the whole scene is one idea — *work has a place and a
direction, and the board responds like a physical object*. Every beat
serves the card's journey: anticipate → travel → neighbours react →
land → count the result.

### Scene 3 — Honest plans (0:16.7–0:25.5) — *show the result forming*

| t | Move | Easing / physics | Attention role |
|---|---|---|---|
| 0.3–2.5s | 10 burndown bars grow bottom-up, staggered 220ms | spring scaleY (slight overshoot = bars "settle" into place) | growth rhythm left→right = time passing |
| 0.4–2.2s | Ideal (dashed, gray) line draws | expo 1800ms | the *promise* appears before the performance |
| 2.6–5.0s | Actual (violet) line draws over the bars | expo 2400ms | the hero stroke: only saturated ink in the scene |
| 2.6s→ | Glowing dot rides the actual line (`offset-path` trace, same 2.4s window) | momentum | a moving point of light is the strongest focus anchor on the chart — the eye rides it |
| 5.0s | "day 6 · today" marker gets a pulsing dot (ping loop) | infinite, subtle | present-moment anchor; the only looping element |
| 5.5s | "on track for scope freeze" fades in, success mint | fade | verdict lands after the data |

**Reasoning:** tension = "will we make the date?" The dashed ideal line is
the doubt; the solid violet line drawing *below* it is the answer. The
trace dot converts a static chart into an event.

### Scene 4 — Release day (0:25.5–0:34.1) — *show the payoff*

| t | Move | Easing / physics | Attention role |
|---|---|---|---|
| 0.1–0.6s | 3 release rows slide in, staggered 120ms | expo-out | sequential emphasis |
| 0.6–4.4s | v1.2.0 progress bar fills 0→100% | momentum 3800ms — slow, deliberate, like a countdown | long linear fill builds anticipation |
| 4.4s | Bar hits 100% — the release content is **complete** | fill end | the premise lands: the work finished |
| 4.7s | Changelog line pops in with check icon | spring 450ms | the artifact generates *from* the finished work, before any label |
| 5.4s | **Pill flips** IN PROGRESS → SHIPPED (color transition 500ms + spring pop 350ms) | spring landing | the flip is the scene's single event; status confirms last |
| 5.9s | Other rows dim to 40% (recede last) | fade 700ms | spotlight: only the shipped row stays bright |

**Reasoning:** release day anxiety = "what's in this and did it make it?"
The fill is suspense; hitting 100% is completion; the changelog line is the
artifact the finished work produces; the flip is the resolution — status
confirms **last**, so the eye ends on the single word that names the outcome.

### Scene 5 — Measured (0:34.1–0:42.9) — *prove it*

| t | Move | Easing / physics | Attention role |
|---|---|---|---|
| 0.1–0.5s | 3 stat cards enter, staggered 120ms | expo-out fade-up | sequential emphasis |
| 0.6–2.2s | Numbers count up (−38%, 68→96%, 14→0), staggered 500ms, cubic ease-out | JS rAF, eased | counting motion is self-announcing; the stagger makes them read as three separate proofs |
| 1.0s / 2.7s / 4.4s | Each card's border pulses violet as its number lands | border-pulse 1.5s | sequential emphasis: "this one, then this one, then this one" |
| 5.5s | "demo metrics" footnote fades in | fade | honesty beat — keeps trust |

**Reasoning:** outcomes must be *numeric* to be credible. Counting up
shows the delta (the improvement), not just the value. The downward count
on "stale tickets" (14→0) is deliberately reversed — subtraction reads as
relief.

### Scene 6 — Your move (0:42.9–end) — *convert attention*

| t | Move | Easing / physics | Attention role |
|---|---|---|---|
| 0.0s | Mark drops in | spring 600ms | brand anchor |
| 0.3–0.8s | Promise line + buttons enter, staggered 120ms | expo-out | reading order |
| 0.8s→ | Primary button glows in a slow 2.4s breath loop | infinite, soft | **the only** looping motion on screen — the eye parks on the action |
| — | No auto-advance; Replay + segment controls remain | — | viewer owns the exit |

**Reasoning:** after ~34s of guided attention, the final frame must make
the next physical action (click) the most alive thing on the page.

---

## 3. Scene transition spec

- **In:** `mi-scene-in` — opacity 0→1, translateY 14px→0, scale 1.02→1,
  900ms expo-out. Applied to the whole scene wrapper (camera settle).
- **Out:** none — scenes hard-cut on the timer. A hard cut *after* a
  completed beat reads as confident editing; a crossfade would blur the
  "one hero at a time" rule.
- **Jump (segment click / replay):** same enter animation, timers reset
  cleanly (remaining-time bookkeeping in the player).

## 4. Accessibility & polish

- `prefers-reduced-motion`: all `.mi` animations/transitions off; scenes
  still auto-advance but every state is legible at rest; captions carry
  the full story with zero motion.
- No audio (autoplay policy + restraint): the outcome chips are the
  "narration track" in text form.
- Segment buttons are real `<button role="tab">` with aria-labels; the
  player is keyboard-reachable.
- All motion is transform/opacity/stroke — no layout thrash; the board
  travel uses `left` only inside a fixed-size relative container.

## 5. Code map

| Spec section | Implementation |
|---|---|
| Easing tokens, keyframes | `src/app/globals.css` (`.mi` block: `mi-scene-in`, `mi-drift`, `mi-pop`, `mi-ring-out`, `mi-rise`, `mi-slide-down`, `mi-grow-bar`, `mi-fill`, `mi-draw`, `mi-trace`, `mi-border-pulse`, `mi-glow`, `mi-chips-dim`, `mi-backdrop`, `mi-backdrop-blend`) |
| Player, timers, pause/resume | `MotionIntro` in `src/components/motion-intro.tsx` |
| Landing-page embed | `src/app/(marketing)/page.tsx` renders `<MotionIntro cinematic />` directly on the page — no browser-chrome frame, no controls; transparent root + `mi-backdrop-blend` edge mask dissolve the grid into the page background so the story plays as part of the hero |
| Caption beat-locking (`headingAt`/`outcomeAt`) | `SCENES` data + caption block in `MotionIntro` |
| Scatter beats | `SceneScatter` |
| Board + anticipation/travel/landing/dimming | `SceneBoard` (stage = travel geometry, arrived = settle-into-slot, landed = status/counter/pop; `dimmed` window) |
| Burndown + trace dot | `SceneSprint` |
| Release suspense + flip | `SceneRelease` (`generated` → `shipped` → `receded` at 4.7/5.4/5.9s) |
| Count-ups + border pulses | `SceneOutcomes` + `CountUp` |
| CTA breath loop | `SceneCta` |