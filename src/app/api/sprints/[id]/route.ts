import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import { updateSprintSchema } from "@/types";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth";
import { canModifyProject } from "@/lib/projects";

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorizedResponse();

    const { id } = await params;
    const body = await req.json();
    const parsed = updateSprintSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
    }

    const current = await prisma.sprint.findUnique({
      where: { id },
      select: { startDate: true, endDate: true, projectId: true },
    });
    if (!current) {
      return NextResponse.json({ error: "Sprint not found" }, { status: 404 });
    }
    if (!(await canModifyProject(user, current.projectId))) {
      return NextResponse.json(
        { error: "You do not have access to this project" },
        { status: 403 }
      );
    }

    const data = parsed.data;
    const nextStart =
      data.startDate === undefined
        ? current.startDate
        : data.startDate
          ? new Date(data.startDate)
          : null;
    const nextEnd =
      data.endDate === undefined
        ? current.endDate
        : data.endDate
          ? new Date(data.endDate)
          : null;

    if (
      nextStart &&
      nextEnd &&
      nextEnd.getTime() < nextStart.getTime()
    ) {
      return NextResponse.json(
        { error: "End date must be on or after the start date" },
        { status: 400 }
      );
    }

    const sprint = await prisma.sprint.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.status !== undefined && { status: data.status }),
        ...(data.goal !== undefined && { goal: data.goal }),
        ...(data.startDate !== undefined && {
          startDate: data.startDate ? new Date(data.startDate) : null,
        }),
        ...(data.endDate !== undefined && {
          endDate: data.endDate ? new Date(data.endDate) : null,
        }),
      },
      include: { _count: { select: { issues: true } } },
    });

    return NextResponse.json(sprint);
  } catch {
    return NextResponse.json({ error: "Failed to update sprint" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorizedResponse();

    const { id } = await params;
    const sprint = await prisma.sprint.findUnique({
      where: { id },
      select: { projectId: true },
    });
    if (!sprint) {
      return NextResponse.json({ error: "Sprint not found" }, { status: 404 });
    }
    if (!(await canModifyProject(user, sprint.projectId))) {
      return NextResponse.json(
        { error: "You do not have access to this project" },
        { status: 403 }
      );
    }
    await prisma.sprint.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    const isNotFound =
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code?: string }).code === "P2025";
    if (isNotFound) {
      return NextResponse.json({ error: "Sprint not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Failed to delete sprint" }, { status: 500 });
  }
}