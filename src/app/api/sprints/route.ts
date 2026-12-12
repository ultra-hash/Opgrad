import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import { createSprintSchema } from "@/types";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth";
import { visibleProjectFilter, canModifyProject } from "@/lib/projects";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId");

    // Sprints of private projects are only listed for members and admins
    const user = await getCurrentUser();
    const sprints = await prisma.sprint.findMany({
      where: {
        ...(projectId ? { projectId } : {}),
        project: visibleProjectFilter(user),
      },
      include: { _count: { select: { issues: true } } },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(sprints);
  } catch {
    return NextResponse.json({ error: "Failed to fetch sprints" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorizedResponse();

    const body = await req.json();
    const parsed = createSprintSchema.safeParse(body);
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

    // Private projects only accept sprints from their members (and admins)
    if (!(await canModifyProject(user, parsed.data.projectId))) {
      return NextResponse.json(
        { error: "You do not have access to this project" },
        { status: 403 }
      );
    }

    const { startDate, endDate } = parsed.data;
    if (startDate && endDate && endDate < startDate) {
      return NextResponse.json(
        { error: "End date must be on or after the start date" },
        { status: 400 }
      );
    }

    const sprint = await prisma.sprint.create({
      data: {
        projectId: parsed.data.projectId,
        creatorId: user.id,
        name: parsed.data.name,
        ...(parsed.data.status && { status: parsed.data.status }),
        goal: parsed.data.goal,
        startDate: startDate ? new Date(startDate) : undefined,
        endDate: endDate ? new Date(endDate) : undefined,
      },
      include: { _count: { select: { issues: true } } },
    });

    return NextResponse.json(sprint, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create sprint" }, { status: 500 });
  }
}