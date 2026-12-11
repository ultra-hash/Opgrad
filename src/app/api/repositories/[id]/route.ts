import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth";
import { userCanManageProject } from "@/lib/projects";

const httpsUrl = z
  .string()
  .url()
  .refine((u) => u.startsWith("https://"), "URL must be https");

const updateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  url: httpsUrl.optional(),
  provider: z.enum(["GITHUB", "FORGEJO"]).optional(),
  defaultBranch: z.string().min(1).max(100).nullable().optional(),
});

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/repositories/[id]
 */
export async function GET(_req: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    const repository = await prisma.repository.findUnique({
      where: { id },
      include: {
        homeProject: { select: { id: true, key: true, name: true } },
        links: {
          include: { project: { select: { id: true, key: true, name: true } } },
        },
        _count: { select: { issues: true } },
      },
    });
    if (!repository) {
      return NextResponse.json({ error: "Repository not found" }, { status: 404 });
    }
    return NextResponse.json(repository);
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch repository" },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/repositories/[id] — edit metadata (name, url, provider, branch).
 * Allowed for the lead/admin of the repository's home project, or of any
 * project the repository is linked into.
 */
export async function PUT(req: Request, { params }: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorizedResponse();

    const { id } = await params;
    const repository = await prisma.repository.findUnique({
      where: { id },
      include: {
        links: { select: { projectId: true } },
      },
    });
    if (!repository) {
      return NextResponse.json({ error: "Repository not found" }, { status: 404 });
    }

    const projectIds = [
      ...(repository.homeProjectId ? [repository.homeProjectId] : []),
      ...repository.links.map((l) => l.projectId),
    ];
    const canEdit = await Promise.any(
      projectIds.map((projectId) => userCanManageProject(user.id, projectId))
    ).catch(() => false);
    if (!canEdit) {
      return NextResponse.json(
        { error: "Only a project lead or an admin can edit this repository" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
    }

    const updated = await prisma.repository.update({
      where: { id },
      data: parsed.data,
      include: {
        homeProject: { select: { id: true, key: true, name: true } },
        _count: { select: { issues: true } },
      },
    });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json(
      { error: "Failed to update repository" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/repositories/[id] — only the lead/admin of the home project.
 * Links and issue tags are removed (issues survive); the home project stays.
 */
export async function DELETE(_req: Request, { params }: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorizedResponse();

    const { id } = await params;
    const repository = await prisma.repository.findUnique({
      where: { id },
    });
    if (!repository) {
      return NextResponse.json({ error: "Repository not found" }, { status: 404 });
    }
    if (!repository.homeProjectId) {
      return NextResponse.json(
        { error: "Repository has no home project" },
        { status: 409 }
      );
    }
    if (!(await userCanManageProject(user.id, repository.homeProjectId))) {
      return NextResponse.json(
        { error: "Only the home project lead or an admin can delete this repository" },
        { status: 403 }
      );
    }

    await prisma.repository.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to delete repository" },
      { status: 500 }
    );
  }
}