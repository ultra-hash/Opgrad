import { prisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Project visibility.
 *
 * Projects are private by default: only members of the project's default
 * group (or the project lead) can see them, plus site ADMINs. Public
 * projects are visible to everyone, including anonymous visitors.
 */

/** Membership = default-group member or project lead. */
export async function canViewProject(
  user: { id: string; role: string } | null,
  projectId: string | null | undefined
): Promise<boolean> {
  if (!projectId) return false;
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      isPublic: true,
      leadId: true,
      groups: {
        where: { isDefault: true },
        select: {
          members: {
            where: { userId: user?.id ?? "__anonymous__" },
            select: { userId: true },
            take: 1,
          },
        },
        take: 1,
      },
    },
  });
  if (!project) return false;
  if (project.isPublic) return true;
  if (!user) return false;
  if (user.role === "ADMIN") return true;
  if (project.leadId === user.id) return true;
  return project.groups.some((g) => g.members.length > 0);
}

/**
 * Prisma where-filter restricting projects to the ones `user` may view.
 * Use as `where` on Project queries or as a relation filter
 * (e.g. `issue.findMany({ where: { project: visibleProjectFilter(user) } })`).
 */
export function visibleProjectFilter(
  user: { id: string; role: string } | null
): Prisma.ProjectWhereInput {
  if (!user) return { isPublic: true };
  if (user.role === "ADMIN") return {};
  return {
    OR: [
      { isPublic: true },
      { leadId: user.id },
      {
        groups: {
          some: { isDefault: true, members: { some: { userId: user.id } } },
        },
      },
    ],
  };
}

/** Ids of all projects `user` may view — handy for filtering child rows. */
export async function visibleProjectIds(
  user: { id: string; role: string } | null
): Promise<string[]> {
  const projects = await prisma.project.findMany({
    where: visibleProjectFilter(user),
    select: { id: true },
  });
  return projects.map((p) => p.id);
}

/**
 * Project management permission, shared across features (releases, repos):
 * the project lead or a site ADMIN may manage project-level settings.
 */
export async function userCanManageProject(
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