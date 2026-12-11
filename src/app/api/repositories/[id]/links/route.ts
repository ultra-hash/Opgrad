import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth";
import { userCanManageProject } from "@/lib/projects";

const linkSchema = z.object({
  projectId: z.uuid(),
});

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * POST /api/repositories/[id]/links — body { projectId }
 * Links an existing repository into another project. The caller must be the
 * lead or an admin of the *target* project.
 */
export async function POST(req: Request, { params }: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorizedResponse();

    const { id } = await params;
    const body = await req.json();
    const parsed = linkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
    }

    const repository = await prisma.repository.findUnique({
      where: { id },
      include: { links: { select: { projectId: true } } },
    });
    if (!repository) {
      return NextResponse.json({ error: "Repository not found" }, { status: 404 });
    }

    const { projectId } = parsed.data;
    if (repository.links.some((l) => l.projectId === projectId)) {
      return NextResponse.json(
        { error: "Repository is already linked to this project" },
        { status: 409 }
      );
    }

    if (!(await userCanManageProject(user.id, projectId))) {
      return NextResponse.json(
        { error: "Only the project lead or an admin can link repositories" },
        { status: 403 }
      );
    }

    await prisma.projectRepository.create({
      data: { projectId, repositoryId: id, addedById: user.id },
    });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Failed to link repository" },
      { status: 500 }
    );
  }
}