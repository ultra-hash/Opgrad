import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";

const updateSchema = z.object({
  title: z.string().max(500).optional(),
  description: z.string().optional(),
  priority: z.enum(["BLOCKER", "CRITICAL", "HIGH", "MEDIUM", "LOW"]).optional(),
  status: z.enum(["BACKLOG", "TO_DO", "IN_PROGRESS", "IN_REVIEW", "DONE", "CLOSED"]).optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  labels: z.array(z.string()).optional(),
  storyPoints: z.number().int().positive().optional(),
  dueDate: z.string().datetime().optional(),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const issue = await prisma.issue.findUnique({
      where: { displayId: id },
      include: {
        project: { select: { key: true, name: true } },
        assignee: { select: { id: true, name: true, email: true, avatarUrl: true } },
        reporter: { select: { id: true, name: true } },
        parentIssue: { select: { displayId: true, title: true } },
        subtasks: {
          include: { assignee: { select: { name: true } } },
        },
        comments: {
          include: { user: { select: { name: true } } },
          orderBy: { createdAt: "asc" },
        },
        history: {
          orderBy: { createdAt: "desc" },
          take: 20,
        },
        _count: { select: { subtasks: true, comments: true } },
      },
    });

    if (!issue) {
      return NextResponse.json({ error: "Issue not found" }, { status: 404 });
    }

    return NextResponse.json(issue);
  } catch {
    return NextResponse.json({ error: "Failed to fetch issue" }, { status: 500 });
  }
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors }, { status: 400 });
    }

    const issue = await prisma.issue.update({
      where: { displayId: id },
      data: parsed.data,
    });

    return NextResponse.json(issue);
  } catch {
    return NextResponse.json({ error: "Failed to update issue" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await prisma.issue.delete({ where: { displayId: id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete issue" }, { status: 500 });
  }
}
