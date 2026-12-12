import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth";
import { canViewProject, userCanManageProject } from "@/lib/projects";
import { isProjectIconKey } from "@/components/project-icon";

const updateSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(1000).nullable().optional(),
  icon: z.string().max(50).nullable().optional(),
  leadId: z.uuid().nullable().optional(),
  visibility: z.enum(["PUBLIC", "ORGANIZATION", "PRIVATE"]).optional(),
  defaultRepositoryId: z.uuid().nullable().optional(),
  status: z.enum(["BACKLOG", "TO_DO", "IN_PROGRESS", "IN_REVIEW", "DONE", "CLOSED"]).optional(),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const project = await prisma.project.findUnique({
      where: { id },
      include: {
        lead: { select: { name: true, avatarUrl: true } },
        members: { include: { user: { select: { name: true, email: true } } } },
        issues: {
          include: {
            assignee: { select: { name: true } },
            _count: { select: { subtasks: true, comments: true } },
          },
        },
        _count: { select: { issues: true, members: true } },
      },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    // Private projects are hidden from non-members (404 hides existence)
    const user = await getCurrentUser();
    if (!(await canViewProject(user, id))) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    return NextResponse.json(project);
  } catch {
    return NextResponse.json({ error: "Failed to fetch project" }, { status: 500 });
  }
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) return unauthorizedResponse();

    const { id } = await params;
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
    }

    const project = await prisma.project.findUnique({ where: { id } });
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    // Project settings are managed by the lead or site admins only
    if (!(await userCanManageProject(currentUser.id, id))) {
      return NextResponse.json(
        { error: "Only the project lead or a site admin can manage this project" },
        { status: 403 }
      );
    }

    // Icon must be a registry key; legacy free-text values may be kept as-is
    if (
      parsed.data.icon !== undefined &&
      parsed.data.icon !== null &&
      parsed.data.icon !== project.icon &&
      !isProjectIconKey(parsed.data.icon)
    ) {
      return NextResponse.json(
        { error: "Icon must be one of the available project icons" },
        { status: 400 }
      );
    }

    // The default repository must be a repository linked into the project
    if (parsed.data.defaultRepositoryId) {
      const link = await prisma.projectRepository.findUnique({
        where: {
          projectId_repositoryId: {
            projectId: id,
            repositoryId: parsed.data.defaultRepositoryId,
          },
        },
      });
      if (!link) {
        return NextResponse.json(
          { error: "Repository must be linked to this project" },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.project.update({
      where: { id },
      data: parsed.data,
    });

    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Failed to update project" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) return unauthorizedResponse();

    const { id } = await params;
    if (!(await userCanManageProject(currentUser.id, id))) {
      return NextResponse.json(
        { error: "Only the project lead or a site admin can delete this project" },
        { status: 403 }
      );
    }
    await prisma.project.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete project" }, { status: 500 });
  }
}
