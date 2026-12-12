import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth";
import { userCanManageProject } from "@/lib/projects";

interface RouteContext {
  params: Promise<{ id: string; projectId: string }>;
}

/**
 * DELETE /api/repositories/[id]/links/[projectId] — unlink a repository from
 * a project. The lead/admin of that project may do this; issues keep their
 * rows but the tag disappears via the issue update in the app layer.
 */
export async function DELETE(_req: Request, { params }: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorizedResponse();

    const { id, projectId } = await params;

    const link = await prisma.projectRepository.findUnique({
      where: { projectId_repositoryId: { projectId, repositoryId: id } },
    });
    if (!link) {
      return NextResponse.json(
        { error: "Link not found" },
        { status: 404 }
      );
    }

    if (!(await userCanManageProject(user.id, projectId))) {
      return NextResponse.json(
        { error: "Only the project lead or an admin can unlink repositories" },
        { status: 403 }
      );
    }

    // Untag issues so they don't reference a repo the project no longer uses.
    await prisma.issue.updateMany({
      where: { repositoryId: id, projectId },
      data: { repositoryId: null },
    });

    // An unlinked repo cannot stay the project's pre-selected default
    await prisma.project.updateMany({
      where: { id: projectId, defaultRepositoryId: id },
      data: { defaultRepositoryId: null },
    });

    await prisma.projectRepository.delete({
      where: { projectId_repositoryId: { projectId, repositoryId: id } },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to unlink repository" },
      { status: 500 }
    );
  }
}