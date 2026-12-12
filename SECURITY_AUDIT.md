# Security Audit — Opgrad

- **Date:** 2026-06-12
- **Branch:** `security/audit` (based on `feat/minimalist-ui` @ `5392d1c`)
- **Scope:** full application code review — 26 API route handlers, auth/session library,
  permission library, page-level gates, Next.js configuration, dependency tree.
- **Method:** manual route-by-route authorization review (every mutation mapped to its
  gate), grep sweeps for injection/XSS sinks (`dangerouslySetInnerHTML`, `innerHTML`,
  `eval`), redirect-handling review, cookie/session review, configuration review,
  `npm audit`. No automated DAST was run; findings are from code inspection.
- **Status key:** Open = not patched. This document precedes any fixes; review first.

## Severity legend

- **Critical / High** — remote compromise of accounts, data, or the server.
- **Medium** — disclosure of personal data, identity forgery, or abuse that needs
  only a low-effort primitive (valid account, known UUID).
- **Low** — abuse requiring effort or trust assumptions, hygiene issues, defense
  in depth.
- **Info** — no direct exploit today; recorded so decisions stay deliberate.

## Summary

| ID | Severity | Title | Area |
|----|----------|-------|------|
| SEC-01 | Medium | Member email addresses exposed to any project viewer (incl. anonymous) | API / PII |
| SEC-02 | Medium | Assignee email addresses exposed to anonymous readers of public issues | API / PII |
| SEC-03 | Medium | Repository metadata and private-project links readable without auth | API / disclosure |
| SEC-04 | Medium | `reporterId` can be set to any user when creating an issue (identity forgery) | API / integrity |
| SEC-05 | Medium | `parentIssueId` not validated to be in the same project | API / integrity |
| SEC-06 | Medium | No rate limiting or lockout on login / register / password endpoints | Auth / abuse |
| SEC-07 | Medium | Dependency ReDoS: `effect ≤3.22.0` via `@prisma/config` (3 high advisories) | Dependencies |
| SEC-08 | Low | User enumeration: register 409 + login timing oracle | Auth |
| SEC-09 | Low | Email change requires no re-auth and no ownership proof | Account |
| SEC-10 | Low | Demo credentials published unconditionally on the login page | Deployment |
| SEC-11 | Low | Any project member can delete any other member's comment | Policy |
| SEC-12 | Low | Unbounded input: issue `description`, `labels` entries/count | Abuse / DoS |
| SEC-13 | Low | No security response headers (CSP, framing, referrer, HSTS) | Hardening |
| SEC-14 | Low | Repo can be linked into a project without home-project consent | Policy |
| SEC-15 | Low | 400 responses echo raw Zod issue arrays (schema-shape disclosure) | Hygiene |
| SEC-16 | Info | CSRF posture relies on `SameSite=Lax` only; no token | Auth |
| SEC-17 | Info | Dead validation schemas (`createUserSchema`/`updateUserSchema`) mention role changes | Hygiene |
| SEC-18 | Info | Session policy: fixed 7-day expiry, no revocation UI, no invalidation on password change | Auth |
| SEC-19 | Info | Session cookie lacks `__Host-` prefix and explicit `maxAge` | Hardening |
| SEC-20 | Info | No auth-event logging (failed logins, deletions) | Observability |

No Critical or High application-level findings. The three `high` advisories from
`npm audit` are consolidated in SEC-07.

---

## Findings

### SEC-01 — Member emails exposed to any project viewer (Medium)

**Location:** `src/app/api/projects/[id]/route.ts` — `GET` handler,
`include: { members: { include: { user: { select: { name: true, email: true } } } } }`.

**Description:** `GET /api/projects/[id]` returns every default-group member's email
whenever the caller may *view* the project. For `PUBLIC` projects that includes
anonymous visitors; for `ORGANIZATION` projects any signed-in user.

**Exploit:** Anonymous or unrelated user requests the project JSON and harvests the
email addresses of the whole team for phishing/spam.

**Impact:** PII disclosure; visibility levels promise "read the project", not "read
the roster's private addresses".

**Recommendation:** Drop `email` from this select (keep `name`, `avatarUrl`), or gate
the members include on `canModifyProject`/admin. The settings UI already receives
members server-side; check what the client actually needs.

---

### SEC-02 — Assignee emails exposed to anonymous readers (Medium)

**Location:** `src/app/api/issues/[id]/route.ts` — `GET` handler,
`assignee: { select: { id: true, name: true, email: true, avatarUrl: true } }`.

**Description:** Same class as SEC-01 on the issue endpoint: on `PUBLIC` projects any
visitor (no session) receives the assignee's email address.

**Exploit:** Crawl display IDs of a public project, collect assignee emails.

**Recommendation:** Remove `email` from the select. If an avatar is wanted, keep
`avatarUrl`; names are already public elsewhere in the app.

---

### SEC-03 — Repository metadata readable without authentication (Medium)

**Location:** `src/app/api/repositories/route.ts` — `GET`;
`src/app/api/repositories/[id]/route.ts` — `GET`.

**Description:** Neither handler calls `getCurrentUser()` or applies
`visibleProjectFilter`. `GET /api/repositories` (no `projectId`) lists **every**
repository with `homeProject` and all `links` (project id/key/name) and issue
counts — including repositories home/link-only on `PRIVATE` projects.
`GET /api/repositories/[id]` does the same for a single repo (needs the UUID).

**Exploit:** Anonymous request to `/api/repositories` enumerates repo names, URLs,
providers, default branches, and the keys/names of private projects they touch.
UUIDs additionally leak through other authenticated responses.

**Impact:** Visibility-model bypass for metadata (names/keys), reconnaissance for
SEC-05/SEC-14-style attacks.

**Recommendation:** Filter by `visibleProjectFilter(user)` on both the repo and its
links (hide links to projects the caller cannot view), or require a session and
intersect with `visibleProjectIds(user)`.

---

### SEC-04 — Reporter impersonation on issue creation (Medium)

**Location:** `src/app/api/issues/route.ts` — `POST`;
`reporterId: parsed.data.reporterId ?? user.id`, with
`createIssueSchema.reporterId: z.uuid().optional()` (`src/types/index.ts`).

**Description:** The API trusts a client-supplied `reporterId`. The UI defaults it to
the session user, but any authenticated member can create issues attributed to any
other user, including site admins.

**Exploit:** `POST /api/issues { reporterId: <admin uuid> }` → activity feed and
issue pages show the admin as reporter; social-engineering and audit-trail poisoning.

**Impact:** Attribution/integrity; undermines the history trail the app is built on.

**Recommendation:** Ignore client `reporterId` entirely (`reporterId: user.id`), or
require `reporterId === user.id` / admin override. Remove the field from the schema.

---

### SEC-05 — Cross-project parent issue (Medium)

**Location:** `src/app/api/issues/route.ts` — `POST` (no validation of
`parsed.data.parentIssueId`); schema at `src/types/index.ts` (`parentIssueId`).

**Description:** `parentIssueId` is accepted without checking that the parent issue
belongs to the same project. Updates cannot reparent (no parent field in
`updateSchema`), so the hierarchy can only be broken at creation.

**Exploit:** A member of project A creates an issue whose parent is an issue in
private project B (UUIDs leak via authenticated responses, e.g. issue JSON includes
`parentIssue` displayId but child creation needs the parent's *internal* id —
obtainable from `GET /api/issues?projectId=A` includes? that returns parent
displayId only; internal ids appear in create/update payloads and issue page
queries). Result: broken breadcrumbs, cross-project tree joins in UI queries.

**Impact:** Data-integrity / visibility confusion (a public project's tree can
reference a private project's issue id, though the private issue itself stays 404).

**Recommendation:** Validate `parentIssueId` exists and shares `projectId`, else 400.

---

### SEC-06 — No rate limiting / lockout on auth endpoints (Medium)

**Location:** `src/app/api/auth/login/route.ts`, `src/app/api/auth/register/route.ts`,
`src/app/api/account/password/route.ts` (and every other state-changing route).

**Description:** Nothing limits request rate or repeated failures. Credentials are
weak in this deployment's own documentation (demo password `password`, see
SEC-10), and scrypt verification is the only cost per attempt.

**Exploit:** Online brute force against `/api/auth/login` (especially admin accounts);
mass account creation via register; password-spray across emails.

**Impact:** Account compromise; resource exhaustion; spam.

**Recommendation:** Add per-IP + per-account throttling (e.g. sliding-window counter
in Postgres or an in-memory limiter behind a single-instance deployment) with
backoff/lockout after N failures; consider exponential delay on failure. Document
the decision if the deployment sits behind a proxy that already throttles.

---

### SEC-07 — Dependency ReDoS in `effect` via Prisma tooling chain (Medium)

**Location:** `npm audit` — 3 high advisories: `effect ≤3.22.0` (GHSA-7589-6fvf-x4pw,
ReDoS in `Schema.TemplateLiteral` compiled regex), reached via
`@prisma/config → prisma ^7.10.1`.

**Description:** The vulnerable package sits in Prisma's **config/CLI** layer. The
runtime client (`@prisma/client`, generated) does not parse user input with
`effect`, so exploitability against the running server is limited; but `prisma`
binaries run in CI/dev (`db push`, `generate`, seed).

**Exploit:** Attacker-controlled strings reaching `effect` template-literal schemas
during CLI runs (e.g. via seed input or config) could hang the process.

**Impact:** Availability (low likelihood in practice), plus audit noise blocking CI.

**Recommendation:** Track upstream: upgrade Prisma when a patched `effect` is pulled
in (`npm audit fix --force` currently proposes a *downgrade* to prisma 6.12 — do not
take that blindly). Alternative: accept and document, since exposure is tooling-only.
Re-run `npm audit` after any Prisma bump.

---

### SEC-08 — User enumeration (Low)

**Location:** `src/app/api/auth/register/route.ts` (409 "An account with this email
already exists"); `src/app/api/auth/login/route.ts` (401 for unknown email returns
without running scrypt; known email runs scrypt first).

**Description:** Two oracle-free primitives combine into enumeration: register
confirms existence by status code; login leaks existence by response timing
(scrypt cost only on existing users).

**Exploit:** Scripted register probes, or timing analysis of login responses,
builds a list of valid accounts — feeds SEC-06 spraying.

**Impact:** Account discovery.

**Recommendation:** Return a generic 200/404-free shape for register (create a
pending record or always 201 with a generic body), or accept enumeration and rely
on SEC-06 throttling; equalize login timing by running a dummy scrypt verify when
the user is absent.

---

### SEC-09 — Email change without re-auth or ownership proof (Low)

**Location:** `src/app/api/account/route.ts` — `PUT`; `src/components/account-profile-form.tsx`.

**Description:** Changing the account email only requires the session cookie. No
current-password check and no verification token for the new address. Uniqueness is
enforced (409), but an unclaimed address can be set freely.

**Exploit:** Session hijack (XSS elsewhere, stolen laptop) → attacker swaps the
email to an address they control → password-reset-style persistence and phishing
from a trusted identity. Even without hijack, users can attach unverified emails.

**Impact:** Account-takeover persistence; impersonation.

**Recommendation:** Require the current password (or a fresh session auth step) for
email changes; optionally send a verification link before the new email becomes
active. At minimum, show the current email again as a confirmation prompt.

---

### SEC-10 — Demo credentials published on the login page (Low)

**Location:** `src/app/(app)/login/page.tsx` — static block listing
`admin@opgrad.dev / dev@opgrad.dev / designer@opgrad.dev — password: password`.

**Description:** Intentional for demos, but rendered in every environment. If this
build is deployed with seed data (or real users reuse the password), the credentials
are public.

**Exploit:** Trivial: visit `/login`.

**Impact:** Full access to seeded demo accounts; in a real deployment with reused
passwords, real accounts.

**Recommendation:** Gate the block on `process.env.NODE_ENV !== "production"` or an
explicit `NEXT_PUBLIC_SHOW_DEMO_CREDENTIALS` flag; also ensure seed passwords are
unique per account in anything beyond local demos.

---

### SEC-11 — Any member can delete any comment (Low)

**Location:** `src/app/api/comments/[id]/route.ts` — `DELETE` gated by
`canModifyProject`; UI `src/components/comments-section.tsx` passes
`canModerate={canComment}`.

**Description:** Comment deletion is allowed for any default-group member, not just
the author or project lead/admin. Replies cascade with the parent.

**Exploit:** A disgruntled or mistaken member deletes the lead's comments (evidence
removal); no audit trail exists for comment deletion.

**Impact:** Integrity of discussion history; social.

**Recommendation:** Decide the policy deliberately: restrict DELETE to
`comment.userId === user.id || user.role === "ADMIN" || isLead`, or keep
member-moderation but record deletions in an audit row. Mirror the UI affordance
with the same rule.

---

### SEC-12 — Unbounded issue text and labels (Low)

**Location:** `src/types/index.ts` — `createIssueSchema.description` (no `.max`),
`labels: z.array(z.string())` (no element max, no array cap); `updateSchema` in
`src/app/api/issues/[id]/route.ts` same (`description`, `labels`).

**Description:** Comment bodies are capped at 10 000 chars and titles at 500, but
issue descriptions accept arbitrary length and labels arrays can be huge with
unbounded strings.

**Exploit:** Authenticated member writes multi-MB descriptions / 100k labels →
storage bloat, slow list/detail queries (each issue row carries labels), UI
re-renders.

**Impact:** Availability/performance degradation; DB bloat.

**Recommendation:** Cap `description` (e.g. 65 535), labels to e.g. 20 entries of
≤ 50 chars each, in both create and update schemas.

---

### SEC-13 — No security response headers (Low)

**Location:** `next.config.js` (only `output: 'standalone'`); no `headers()` in layouts.

**Description:** No `Content-Security-Policy`, `X-Frame-Options`/`frame-ancestors`,
`Referrer-Policy`, `Permissions-Policy`, or `Strict-Transport-Security` anywhere.

**Exploit:** Clickjacking of authenticated pages (frame injection); absence of CSP
removes a defense-in-depth layer against injected script (currently React escaping
makes injection unlikely — see "Verified controls").

**Impact:** Defense in depth only, given no known XSS sink today.

**Recommendation:** Add a `headers()` entry in the root layout or `next.config.js`:
`frame-ancestors 'none'`, `Referrer-Policy: strict-origin-when-cross-origin`,
`Permissions-Policy` minimal, HSTS once behind TLS, and a CSP tuned for Next
(`'self'`, `'unsafe-inline'` for styles/scripts as needed, or nonces).

---

### SEC-14 — Repo linking without home-project consent (Low)

**Location:** `src/app/api/repositories/[id]/links/route.ts` — `POST` (gate:
`userCanManageProject(user.id, projectId)` of the *target* only).

**Description:** A target project's lead/admin can link **any** repository UUID into
their project; the home project's lead is not consulted. Linking makes the repo's
name/URL selectable and taggable there, and exposes it in the target's repositories
panel.

**Exploit:** Lead of project B (e.g. a PUBLIC project whose lead is any user) links
a private repo of project A by UUID → the repo's metadata becomes visible to B's
members and its issues taggable.

**Impact:** Cross-tenant metadata exposure (requires UUID + being a lead).

**Recommendation:** Require consent: only the home project's lead/admin (or a site
admin) may create links, or auto-approve links only when both leads are the same
user / repo has no home project. Alternatively accept as intended collaboration and
document it.

---

### SEC-15 — Raw Zod issues returned on 400 (Low)

**Location:** every route, e.g. `src/app/api/issues/route.ts`,
`src/app/api/auth/login/route.ts` (`{ error: parsed.error.issues }`).

**Description:** Validation failures echo the full Zod issue array (paths, expected
types, custom messages). Useful feedback for forms today, but it discloses schema
shape (field names, enum values, caps) to attackers probing inputs.

**Impact:** Minor reconnaissance value; also inconsistent with the generic-string
errors some routes use.

**Recommendation:** Keep a mapped, user-friendly message per field for forms (the
client already renders `issues[].message`), and return a generic `{ error: "Invalid
request" }` for non-form callers, or simply accept and document.

---

### SEC-16 — CSRF posture (Info)

**Location:** `src/lib/auth.ts` cookie options (`sameSite: "lax"`); all mutations are
JSON `POST/PUT/DELETE`.

**Description:** `SameSite=Lax` blocks cross-site *subrequest* cookie sending, which
covers every mutation route (none are GET). There is no CSRF token and no
`Origin`/`Fetch-Site` check. Residual risk: a same-site attacker context (e.g. a
compromised subdomain, or future top-level-GET mutations) could ride the cookie;
also `lax` sends the cookie on top-level cross-site GETs, so any future GET-mutation
would be CSRF-able immediately.

**Recommendation:** Keep mutations strictly non-GET; add a cheap
`Origin`/`Host` equality check on state-changing routes as defense in depth; never
introduce GET-mutations.

---

### SEC-17 — Dead role-mutation schemas (Info)

**Location:** `src/types/index.ts` — `createUserSchema`, `updateUserSchema`
(include `role`); no route imports them.

**Description:** Unused validation shapes suggest a user-administration API that
does not exist. If someone later wires them up without an admin gate, role
escalation appears for free.

**Recommendation:** Delete both schemas (and their exported types) until a real,
admin-gated user-administration feature is designed.

---

### SEC-18 — Session lifecycle policy (Info)

**Location:** `src/lib/auth.ts` (7-day fixed expiry, no sliding renewal, no
revocation endpoint), `src/app/api/account/password/route.ts` (other sessions
survive a password change — the UI copy states this).

**Description:** Sessions are DB-backed and hashed (good), but users cannot see or
revoke them; stolen cookies stay valid up to 7 days even after a password change.

**Recommendation:** Consider: invalidate other sessions on password change (cheap:
`deleteMany({ userId, not: current })`), and a "signed-in sessions" list under
`/account` later if the product needs it.

---

### SEC-19 — Cookie hardening details (Info)

**Location:** `src/lib/auth.ts` — `cookieStore.set(COOKIE_NAME, token, { httpOnly,
secure (prod), sameSite: "lax", path: "/", expires })`.

**Description:** Solid basics (httpOnly, hashed token, 32-byte entropy, expiry).
Missing: `__Host-` name prefix (pins Secure + origin, blocks subdomain cookie
injection) and an explicit `maxAge`.

**Recommendation:** When moving to production TLS, rename to `__Host-opgrad_session`
and set `maxAge` alongside `expires`.

---

### SEC-20 — No auth/event audit logging (Info)

**Location:** app-wide; domain history exists for issues/releases but not for
logins, logouts, registrations, project deletions, comment deletions (SEC-11).

**Description:** Security-relevant events leave no trace, so compromise cannot be
reconstructed after the fact.

**Recommendation:** Structured logs (or a table) for login success/failure,
registration, project/release deletion, and permission denials (403s). Keep PII out
of log lines beyond user ids.

---

## Verified controls (checked, no action needed)

- **Open redirects:** `safeNextPath()` on `/login` and `/register` accepts only
  relative same-site targets (`src/app/(app)/login/page.tsx`, `register/page.tsx`).
- **Existence hiding:** private projects 404 on `GET /api/projects/[id]`,
  `GET /api/issues/[id]`, `GET /api/releases/[id]`; list endpoints use
  `visibleProjectFilter`.
- **View vs write split:** `canViewProject` / `canModifyProject` /
  `userCanManageProject` in `src/lib/projects.ts`; every mutation route audited
  maps to a write gate; public/organization viewers are read-only (covered by
  `tests/project-visibility.spec.ts`).
- **Sessions:** httpOnly cookie, SHA-256-hashed 32-byte tokens, expiry enforced,
  row deleted on logout, new token per login (no fixation).
- **Passwords:** scrypt with per-user salt, `timingSafeEqual`, transparent upgrade
  of legacy plaintext hashes on login and password change.
- **Injection/XSS:** Prisma parameterized queries only; no raw SQL in app code;
  no `dangerouslySetInnerHTML`/`innerHTML`/`eval` anywhere in `src/`; React
  escaping covers comment/label/title rendering.
- **Sensitive mutations:** project creation admin-only; project settings/delete
  lead/admin; release lifecycle lead/admin with transition map + append-only
  history; repository create/edit/delete lead/admin; assignee restricted to project
  members server-side; release/repository tags validated same-project/linked;
  default repository must be linked.
- **Secrets:** `.env` gitignored; only `.env.example` (placeholder values) tracked.
- **Error handling:** 500 responses are generic strings; no stack traces leaked.
- **Dependency tree (runtime):** `npm audit` clean apart from SEC-07.

## Suggested patch order (for review, not yet applied)

1. SEC-01 / SEC-02 (drop email selects) — trivial, removes PII exposure.
2. SEC-04 / SEC-05 (reporter + parent validation) — small API changes + tests.
3. SEC-03 (repository visibility filter) — one shared helper, covers both GETs.
4. SEC-12 / SEC-15 (input caps, error mapping) — schema-only changes.
5. SEC-06 / SEC-08 (throttling + enumeration) — design decision needed first.
6. SEC-09 / SEC-10 / SEC-11 / SEC-14 — product policy decisions.
7. SEC-13 / SEC-19 (headers, cookie prefix) — deployment-coupled.
8. SEC-07 — upstream dependency watch.