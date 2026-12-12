import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth";
import { visibleProjectFilter, canModifyProject } from "@/lib/projects";

const createSchema = z.object({
  projectId: z.uuid(),
  name: z.string().min(1).max(100),
  description: z.string().max(500).nullish(),
});

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId");

    // Releases of private projects are only listed for members and admins
    const user = await getCurrentUser();
    const releases = await prisma.release.findMany({
      where: {
        ...(projectId ? { projectId } : {}),
        project: visibleProjectFilter(user),
      },
      include: { _count: { select: { issues: true } } },
      orderBy: [{ releasedAt: { sort: "desc", nulls: "last" } }, { name: "asc" }],
    });

    return NextResponse.json(releases);
  } catch {
    return NextResponse.json({ error: "Failed to fetch releases" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorizedResponse();

    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
    }

    const project = await prisma.project.findUnique({
      where: { id: parsed.data.projectId },
      select: { id: true },
    });
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    // Private projects only accept releases from their members (and admins)
    if (!(await canModifyProject(user, parsed.data.projectId))) {
      return NextResponse.json(
        { error: "You do not have access to this project" },
        { status: 403 }
      );
    }

    try {
      // New releases always start PLANNED; the lifecycle (and releasedAt)
      // is only advanced through the status transition endpoint.
      const release = await prisma.release.create({
        data: {
          projectId: parsed.data.projectId,
          name: parsed.data.name,
          description: parsed.data.description ?? null,
          status: "PLANNED",
          history: {
            create: {
              userId: user.id,
              field: "status",
              oldValue: null,
              newValue: "PLANNED",
            },
          },
        },
        include: { _count: { select: { issues: true } } },
      });
      return NextResponse.json(release, { status: 201 });
    } catch (err) {
      const isDuplicate =
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        (err as { code?: string }).code === "P2002";
      if (isDuplicate) {
        return NextResponse.json(
          { error: `A release named "${parsed.data.name}" already exists in this project` },
          { status: 409 }
        );
      }
      throw err;
    }
  } catch {
    return NextResponse.json({ error: "Failed to create release" }, { status: 500 });
  }
}