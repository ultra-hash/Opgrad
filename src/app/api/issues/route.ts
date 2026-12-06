import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";

const createSchema = z.object({
  projectId: z.string().uuid(),
  parentIssueId: z.string().uuid().optional(),
  type: z.enum(["EPIC", "STORY", "TASK", "BUG", "SUBTASK"]).default("TASK"),
  title: z.string().min(1).max(500),
  description: z.string().optional(),
  priority: z.enum(["BLOCKER", "CRITICAL", "HIGH", "MEDIUM", "LOW"]).default("MEDIUM"),
  status: z.enum(["BACKLOG", "TO_DO", "IN_PROGRESS", "IN_REVIEW", "DONE", "CLOSED"]).default("BACKLOG"),
  assigneeId: z.string().uuid().optional(),
  labels: z.array(z.string()).default([]),
  storyPoints: z.number().int().positive().optional(),
  dueDate: z.string().datetime().optional(),
});

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId");
    const status = searchParams.get("status");
    const type = searchParams.get("type");
    const assigneeId = searchParams.get("assigneeId");

    const where: Record<string, unknown> = {};
    if (projectId) where.projectId = projectId;
    if (status) where.status = status;
    if (type) where.type = type;
    if (assigneeId) where.assigneeId = assigneeId;

    const issues = await prisma.issue.findMany({
      where,
      include: {
        project: { select: { key: true } },
        assignee: { select: { name: true } },
        parentIssue: { select: { displayId: true } },
        _count: { select: { subtasks: true, comments: true } },
      },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json(issues);
  } catch {
    return NextResponse.json({ error: "Failed to fetch issues" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors }, { status: 400 });
    }

    // Generate display ID
    const project = await prisma.project.findUnique({
      where: { id: parsed.data.projectId },
      select: { key: true },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const issueCount = await prisma.issue.count({ where: { projectId: parsed.data.projectId } });
    const displayId = `${project.key}-${issueCount + 1}`;

    const issue = await prisma.issue.create({
      data: { ...parsed.data, displayId },
      include: {
        project: { select: { key: true } },
        assignee: { select: { name: true } },
        _count: { select: { subtasks: true, comments: true } },
      },
    });

    return NextResponse.json(issue, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create issue" }, { status: 500 });
  }
}
