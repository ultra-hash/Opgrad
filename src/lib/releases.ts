import { prisma } from "@/lib/db";

/**
 * Release lifecycle rules.
 *
 * PLANNED → IN_PROGRESS → RELEASED → CLOSED
 *
 * Deterministic transition map:
 *  - PLANNED      → IN_PROGRESS (start working on it)
 *  - IN_PROGRESS  → PLANNED (roll back) or RELEASED (cut)
 *  - RELEASED     → CLOSED (archive)
 *  - CLOSED       → (terminal)
 *
 * Only the project lead or a site ADMIN may transition a release.
 */

export const RELEASE_STATUSES = [
  "PLANNED",
  "IN_PROGRESS",
  "RELEASED",
  "CLOSED",
] as const;

export type ReleaseStatusValue = (typeof RELEASE_STATUSES)[number];

const TRANSITIONS: Record<ReleaseStatusValue, ReleaseStatusValue[]> = {
  PLANNED: ["IN_PROGRESS"],
  IN_PROGRESS: ["PLANNED", "RELEASED"],
  RELEASED: ["CLOSED"],
  CLOSED: [],
};

export function isValidReleaseStatus(
  value: unknown
): value is ReleaseStatusValue {
  return (
    typeof value === "string" &&
    (RELEASE_STATUSES as readonly string[]).includes(value)
  );
}

export function isValidTransition(
  from: ReleaseStatusValue,
  to: ReleaseStatusValue
): boolean {
  return TRANSITIONS[from].includes(to);
}

export function statusLabel(status: ReleaseStatusValue): string {
  switch (status) {
    case "PLANNED":
      return "Planned";
    case "IN_PROGRESS":
      return "In progress";
    case "RELEASED":
      return "Released";
    case "CLOSED":
      return "Closed";
  }
}

/** Project lead or site ADMIN may manage (transition) a release. */
export async function userCanManageRelease(
  userId: string,
  projectId: string
): Promise<boolean> {
  const [project, user] = await Promise.all([
    prisma.project.findUnique({
      where: { id: projectId },
      select: { leadId: true },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    }),
  ]);
  if (!project || !user) return false;
  return project.leadId === userId || user.role === "ADMIN";
}