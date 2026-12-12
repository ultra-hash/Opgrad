import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import { createIssueSchema } from "@/types";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth";
import { visibleProjectFilter, canModifyProject, isProjectMember } from "@/lib/projects";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId");
    const status = searchParams.get("status");
    const type = searchParams.get("type");
    const assigneeId = searchParams.get("assigneeId");

    // Issues of private projects are only listed for members and admins
    const user = await getCurrentUser();
    const where: Record<string, unknown> = {
      project: visibleProjectFilter(user),
    };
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
    const user = await getCurrentUser();
    if (!user) return unauthorizedResponse();

    const body = await req.json();
    const parsed = createIssueSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
    }

    // Generate display ID
    const project = await prisma.project.findUnique({
      where: { id: parsed.data.projectId },
      select: { key: true },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    // Private projects only accept issues from their members (and admins)
    // Writes require project membership (or site admin); public viewers are read-only
    if (!(await canModifyProject(user, parsed.data.projectId))) {
      return NextResponse.json(
        { error: "You do not have access to this project" },
        { status: 403 }
      );
    }

    // Assignees must be members of the issue's project
    if (
      parsed.data.assigneeId &&
      !(await isProjectMember(parsed.data.projectId, parsed.data.assigneeId))
    ) {
      return NextResponse.json(
        { error: "Assignee must be a member of this project" },
        { status: 400 }
      );
    }

    // Tagging rule (same as updates): the repo must be linked into the project
    if (parsed.data.repositoryId) {
      const link = await prisma.projectRepository.findUnique({
        where: {
          projectId_repositoryId: {
            projectId: parsed.data.projectId,
            repositoryId: parsed.data.repositoryId,
          },
        },
      });
      if (!link) {
        return NextResponse.json(
          { error: "Repository is not linked to this project" },
          { status: 400 }
        );
      }
    }

    // Generate display ID: highest existing issue number + 1
    // (count-based numbering would collide after deletions).
    // Retry on unique-constraint violations from concurrent creates.
    for (let attempt = 0; attempt < 5; attempt++) {
      const existing = await prisma.issue.findMany({
        where: { projectId: parsed.data.projectId },
        select: { displayId: true },
      });
      const maxNumber = existing.reduce((max, issue) => {
        const n = parseInt(issue.displayId.split("-").pop() ?? "", 10);
        return Number.isFinite(n) && n > max ? n : max;
      }, attempt);
      const displayId = `${project.key}-${maxNumber + 1}`;

      try {
        const issue = await prisma.issue.create({
          data: {
            ...parsed.data,
            displayId,
            // Reporter can be set explicitly; defaults to the session user
            reporterId: parsed.data.reporterId ?? user.id,
          },
          include: {
            project: { select: { key: true } },
            assignee: { select: { name: true } },
            _count: { select: { subtasks: true, comments: true } },
          },
        });

        return NextResponse.json(issue, { status: 201 });
      } catch (err) {
        const isCollision =
          typeof err === "object" &&
          err !== null &&
          "code" in err &&
          (err as { code?: string }).code === "P2002";
        if (!isCollision || attempt === 4) throw err;
      }
    }

    return NextResponse.json({ error: "Failed to create issue" }, { status: 500 });
  } catch {
    return NextResponse.json({ error: "Failed to create issue" }, { status: 500 });
  }
}
