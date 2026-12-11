import { prisma } from "@/lib/db";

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