# Opgrad — Motion Graph Intro

**Status:** script + implemented web version (`/intro`)
**Format:** 6-scene motion graphic, ~43s auto-playing + terminal CTA
**Tone:** calm, confident, developer-dark. No stock music hype, no feature-dump.

---

## Logline

> Your team doesn't need more tools — it needs one place where work moves.
> Opgrad turns scattered tickets into shipped releases.

## Audience

Engineering leads and small product teams evaluating a self-hosted
alternative to Jira/Linear. They are skeptical of feature checklists,
so the intro is **outcome-oriented**: every scene ends on a result the
viewer's workday gets better *because of* the product, not because of a
feature name.

## Narrative principle

Each scene follows the same arc:

**Tension → Product moment → Outcome caption**

1. *Tension* — the problem as the viewer feels it (not as a spec sheet).
2. *Product moment* — show the real product surface (board, burndown,
   release list) doing the work in motion.
3. *Outcome* — one sentence naming the better result. This is the line
   that stays on screen.

We never say "Opgrad has a Kanban board." We say "every ticket has an
owner and a next step" — and show the board proving it.

---

## Scene script

| # | Time | Scene | Visual (motion) | On-screen outcome caption |
|---|------|-------|-----------------|---------------------------|
| 1 | 0:00–0:08 | **The scatter** | Ticket fragments, chat bubbles and email snippets rain down one at a time in random order — each landing with an impact squash — around an empty center; only at the end does the Opgrad mark reveal at the center. | "Your work is everywhere. Your tracker should be the one place it isn't." |
| 2 | 0:08–0:17 | **Work moves** | The board assembles itself. A hero card travels To Do → In Progress → Done; when it leaves a slot the card below rises into it, and arriving columns' cards slide down to make room; counters tick on each landing. | "Every ticket has an owner and a next step." |
| 3 | 0:17–0:25 | **Plans that stay honest** | Sprint panel opens. Burndown bars grow day by day while the ideal line draws itself; the actual line converges below it with a glowing trace dot. "Day 6 · today" marker pulses. | "You ship on the date you promised." |
| 4 | 0:25–0:34 | **Release day, minus the panic** | Release rows slide in. v1.2.0's progress bar fills to 100% (work complete); the changelog-ready line generates from the finished work; then the status pill flips IN PROGRESS → SHIPPED. | "Release day without the fire drill." |
| 5 | 0:34–0:43 | **The outcome, measured** | Three stat cards count up: cycle time ↓ 38%, sprint on-time rate ↑ to 96%, stale tickets → 0. Each number lands with a soft pop and a border pulse. | "Teams run faster with less coordination overhead." |
| 6 | 0:43–end | **Invitation** | Scene dims; mark + promise reappear: "Start your first sprint tonight." Two actions: **Create your workspace** / **Watch again**. Footer line: open source · AGPL · self-hosted. | "Free forever. No open-core bait." |

**Total runtime:** ~43s + CTA hold. Slide durations follow the rule
*duration ≥ last animation end + 2s* (see `CHOREOGRAPHY.md`), so every
beat and caption fully lands before each cut. Scene 6 is terminal — the
player waits for the viewer instead of looping.

## Voice-over (optional, ~140 words)

> Your team's work is scattered across chats, emails, and half-remembered
> standups. *(Scene 1)*
> Opgrad gives it one home. Watch a ticket move — every one of them has
> an owner and a next step. *(Scene 2)*
> Plans stay honest: the burndown tells the truth, so you ship on the
> date you promised. *(Scene 3)*
> And release day stops being a fire drill — scope, status, and changelog
> in one view. *(Scene 4)*
> The result: faster cycles, fewer meetings, zero stale tickets. *(Scene 5)*
> Opgrad. Open source, self-hosted, free forever. Start your first sprint
> tonight. *(Scene 6)*

## Production notes

- **Move-by-move plan:** `CHOREOGRAPHY.md` (same folder) specifies every
  beat — timing, easing, physics model, and attention-guidance reasoning —
  and maps each spec section to its code location.
- **Implemented version:** `src/app/(marketing)/intro/page.tsx` +
  `src/components/motion-intro.tsx`. Pure CSS/SVG animation + a tiny
  scene-timeline player — no video assets, no animation library, so it
  stays in the repo's zero-dependency spirit and can be recorded
  directly (screen-capture `/intro` at 1920×1080 for a shareable MP4/GIF).
- **Accessibility:** honors `prefers-reduced-motion` (animations
  disabled, scenes still legible), captions carry the full narrative
  without audio, player has pause/replay/segment-skip controls.
- **Design tokens:** uses the app's dark-console palette (`globals.css`)
  — near-black surfaces, violet accent, mono labels, semantic success/
  warning inks. The intro looks like the product, because it is built
  from the product's own UI vocabulary (status pills, cards, panels).
- **Reuse:** scene mockups mirror the landing page's existing mockup
  primitives (browser chrome, StatusPill colors, burndown data) so the
  intro and landing page stay visually consistent.