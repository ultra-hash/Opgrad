import { prisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Project visibility.
 *
 * - PUBLIC: anyone may read the project, including anonymous visitors;
 *   viewers are read-only.
 * - ORGANIZATION: any signed-in user may read the project; read-only.
 * - PRIVATE: only project members (default-group members or the lead),
 *   plus site ADMINs, may read — and modify.
 *
 * In every mode site ADMINs keep full access.
 */
export async function canViewProject(
  user: { id: string; role: string } | null,
  projectId: string | null | undefined
): Promise<boolean> {
  if (!projectId) return false;
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      visibility: true,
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
  if (project.visibility === "PUBLIC") return true;
  if (!user) return false;
  if (project.visibility === "ORGANIZATION") return true;
  if (user.role === "ADMIN") return true;
  if (project.leadId === user.id) return true;
  return project.groups.some((g) => g.members.length > 0);
}

/**
 * Whether `user` may modify project content (issues, comments, sprints,
 * releases, membership): site ADMINs, the project lead, or members of the
 * project's default group. Visibility alone never grants write access —
 * public and organization viewers are read-only.
 */
export async function canModifyProject(
  user: { id: string; role: string } | null,
  projectId: string | null | undefined
): Promise<boolean> {
  if (!user || !projectId) return false;
  if (user.role === "ADMIN") return true;
  return isProjectMember(projectId, user.id);
}

/**
 * Prisma where-filter restricting projects to the ones `user` may view.
 * Use as `where` on Project queries or as a relation filter
 * (e.g. `issue.findMany({ where: { project: visibleProjectFilter(user) } })`).
 */
export function visibleProjectFilter(
  user: { id: string; role: string } | null
): Prisma.ProjectWhereInput {
  if (!user) return { visibility: "PUBLIC" };
  if (user.role === "ADMIN") return {};
  return {
    OR: [
      { visibility: { in: ["PUBLIC", "ORGANIZATION"] } },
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
 * Users who may be assigned issues in a project: members of the project's
 * default group plus the project lead. Used to populate assignee pickers.
 */
export async function getProjectMemberUsers(
  projectId: string
): Promise<{ id: string; name: string }[]> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      lead: { select: { id: true, name: true } },
      groups: {
        where: { isDefault: true },
        select: {
          members: {
            select: { user: { select: { id: true, name: true } } },
          },
        },
        take: 1,
      },
    },
  });
  if (!project) return [];

  const byId = new Map<string, { id: string; name: string }>();
  if (project.lead) byId.set(project.lead.id, project.lead);
  for (const group of project.groups) {
    for (const member of group.members) {
      byId.set(member.user.id, member.user);
    }
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Whether a user may be assigned issues in a project (default-group member
 * or project lead). Enforced by the issue create/update APIs.
 */
export async function isProjectMember(
  projectId: string,
  userId: string
): Promise<boolean> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      leadId: true,
      groups: {
        where: { isDefault: true },
        select: {
          members: {
            where: { userId },
            select: { userId: true },
            take: 1,
          },
        },
        take: 1,
      },
    },
  });
  if (!project) return false;
  if (project.leadId === userId) return true;
  return project.groups.some((g) => g.members.length > 0);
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