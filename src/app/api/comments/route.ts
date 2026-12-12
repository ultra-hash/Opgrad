import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import { createCommentSchema } from "@/types";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth";
import { visibleProjectFilter, canModifyProject } from "@/lib/projects";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const issueId = searchParams.get("issueId");

    // Comments on issues of private projects are hidden from non-members
    const user = await getCurrentUser();
    const comments = await prisma.comment.findMany({
      where: {
        ...(issueId ? { issueId } : {}),
        issue: { project: visibleProjectFilter(user) },
      },
      include: { user: { select: { id: true, name: true, avatarUrl: true } } },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json(comments);
  } catch {
    return NextResponse.json({ error: "Failed to fetch comments" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorizedResponse();

    const body = await req.json();
    const parsed = createCommentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
    }

    const { issueId, parentCommentId, body: commentBody } = parsed.data;

    // Issue must exist
    const issue = await prisma.issue.findUnique({
      where: { id: issueId },
      select: { id: true, projectId: true },
    });
    if (!issue) {
      return NextResponse.json({ error: "Issue not found" }, { status: 404 });
    }

    // Private projects only accept comments from their members (and admins)
    // Commenting requires project membership (or site admin); viewers are read-only
    if (!(await canModifyProject(user, issue.projectId))) {
      return NextResponse.json(
        { error: "You do not have access to this project" },
        { status: 403 }
      );
    }

    // Reply parent must exist and belong to the same issue
    if (parentCommentId) {
      const parent = await prisma.comment.findUnique({
        where: { id: parentCommentId },
        select: { id: true, issueId: true },
      });
      if (!parent) {
        return NextResponse.json({ error: "Parent comment not found" }, { status: 404 });
      }
      if (parent.issueId !== issueId) {
        return NextResponse.json(
          { error: "Parent comment belongs to a different issue" },
          { status: 400 }
        );
      }
    }

    const comment = await prisma.comment.create({
      data: {
        issueId,
        userId: user.id,
        parentCommentId,
        body: commentBody,
      },
      include: {
        user: { select: { id: true, name: true, avatarUrl: true } },
      },
    });

    return NextResponse.json(comment, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create comment" }, { status: 500 });
  }
}