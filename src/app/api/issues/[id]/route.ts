import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth";
import { canViewProject, canModifyProject, isProjectMember } from "@/lib/projects";

const updateSchema = z.object({
  title: z.string().max(500).optional(),
  description: z.string().optional(),
  priority: z.enum(["BLOCKER", "CRITICAL", "HIGH", "MEDIUM", "LOW"]).optional(),
  status: z.enum(["BACKLOG", "TO_DO", "IN_PROGRESS", "IN_REVIEW", "DONE", "CLOSED"]).optional(),
  assigneeId: z.uuid().nullable().optional(),
  labels: z.array(z.string()).optional(),
  releaseId: z.uuid().nullable().optional(),
  repositoryId: z.uuid().nullable().optional(),
  storyPoints: z.number().int().positive().nullable().optional(),
  dueDate: z.iso.datetime().nullable().optional(),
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
          include: { user: { select: { name: true } } },
        },
        _count: { select: { subtasks: true, comments: true } },
      },
    });

    if (!issue) {
      return NextResponse.json({ error: "Issue not found" }, { status: 404 });
    }

    // Issues of private projects are hidden from non-members
    const user = await getCurrentUser();
    if (!(await canViewProject(user, issue.projectId))) {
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
    const currentUser = await getCurrentUser();
    if (!currentUser) return unauthorizedResponse();

    const { id } = await params;
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
    }

    const current = await prisma.issue.findUnique({
      where: { displayId: id },
      select: {
        id: true,
        title: true,
        status: true,
        priority: true,
        assigneeId: true,
        releaseId: true,
        repositoryId: true,
        projectId: true,
        storyPoints: true,
        dueDate: true,
        labels: true,
        assignee: { select: { name: true } },
        repository: { select: { name: true } },
      },
    });
    if (!current) {
      return NextResponse.json({ error: "Issue not found" }, { status: 404 });
    }

    // Only members of the issue's project (or site admins) may update it
    if (!(await canModifyProject(currentUser, current.projectId))) {
      return NextResponse.json(
        { error: "You do not have access to this project" },
        { status: 403 }
      );
    }

    // Narrowed copies for use inside the track() closure below
    const before = current;
    const actorId = currentUser.id;

    const data = parsed.data;

    // Build an audit trail of changed fields for IssueHistory
    const historyEntries: {
      issueId: string;
      userId: string;
      field: string;
      oldValue: string | null;
      newValue: string | null;
    }[] = [];

    function track(field: string, oldValue: string | null, newValue: string | null) {
      if (oldValue !== newValue) {
        historyEntries.push({
          issueId: before.id,
          userId: actorId,
          field,
          oldValue,
          newValue,
        });
      }
    }

    if (data.status !== undefined) track("status", before.status, data.status);
    if (data.priority !== undefined) track("priority", before.priority, data.priority);
    if (data.title !== undefined) track("title", before.title, data.title);
    if (data.assigneeId !== undefined) {
      // Assignees must be members of the issue's project (unassigning is fine)
      if (
        data.assigneeId &&
        !(await isProjectMember(current.projectId, data.assigneeId))
      ) {
        return NextResponse.json(
          { error: "Assignee must be a member of this project" },
          { status: 400 }
        );
      }
      const oldName = before.assignee?.name ?? "Unassigned";
      let newName = "Unassigned";
      if (data.assigneeId) {
        const assignee = await prisma.user.findUnique({
          where: { id: data.assigneeId },
          select: { name: true },
        });
        newName = assignee?.name ?? "Unknown";
      }
      track("assignee", oldName, newName);
    }
    if (data.storyPoints !== undefined) {
      track(
        "storyPoints",
        before.storyPoints != null ? String(before.storyPoints) : null,
        data.storyPoints != null ? String(data.storyPoints) : null
      );
    }
    if (data.dueDate !== undefined) {
      track(
        "dueDate",
        before.dueDate ? before.dueDate.toISOString() : null,
        data.dueDate ?? null
      );
    }
    if (data.labels !== undefined) {
      track(
        "labels",
        before.labels.join(", ") || null,
        data.labels.join(", ") || null
      );
    }
    if (data.releaseId !== undefined) {
      let oldName: string | null = null;
      if (before.releaseId) {
        const rel = await prisma.release.findUnique({
          where: { id: before.releaseId },
          select: { name: true },
        });
        oldName = rel?.name ?? null;
      }
      let newName: string | null = null;
      if (data.releaseId) {
        const rel = await prisma.release.findUnique({
          where: { id: data.releaseId },
          select: { name: true, status: true, projectId: true },
        });
        if (!rel) {
          return NextResponse.json({ error: "Release not found" }, { status: 404 });
        }
        // Tagging rules: the release must belong to the same project and
        // must not have shipped or been archived yet
        if (rel.projectId !== current.projectId) {
          return NextResponse.json(
            { error: "Release belongs to a different project" },
            { status: 400 }
          );
        }
        if (rel.status === "RELEASED" || rel.status === "CLOSED") {
          return NextResponse.json(
            { error: `Release ${rel.name} is ${rel.status.toLowerCase()} and cannot receive new issues` },
            { status: 409 }
          );
        }
        newName = rel.name;
      }
      track("release", oldName, newName);
    }
    if (data.repositoryId !== undefined) {
      const oldName = before.repository?.name ?? null;
      let newName: string | null = null;
      if (data.repositoryId) {
        const repo = await prisma.repository.findUnique({
          where: { id: data.repositoryId },
          include: { links: { select: { projectId: true } } },
        });
        if (!repo) {
          return NextResponse.json({ error: "Repository not found" }, { status: 404 });
        }
        // Tagging rule: the repo must be linked into the issue's project
        if (!repo.links.some((l) => l.projectId === current.projectId)) {
          return NextResponse.json(
            { error: "Repository is not linked to this project" },
            { status: 400 }
          );
        }
        newName = repo.name;
      }
      track("repository", oldName, newName);
    }

    const issue = await prisma.issue.update({
      where: { displayId: id },
      data,
    });

    if (historyEntries.length > 0) {
      await prisma.issueHistory.createMany({ data: historyEntries });
    }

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
    const currentUser = await getCurrentUser();
    if (!currentUser) return unauthorizedResponse();

    const { id } = await params;
    const issue = await prisma.issue.findUnique({
      where: { displayId: id },
      select: { projectId: true },
    });
    if (!issue) {
      return NextResponse.json({ error: "Issue not found" }, { status: 404 });
    }
    if (!(await canModifyProject(currentUser, issue.projectId))) {
      return NextResponse.json(
        { error: "You do not have access to this project" },
        { status: 403 }
      );
    }
    await prisma.issue.delete({ where: { displayId: id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete issue" }, { status: 500 });
  }
}
