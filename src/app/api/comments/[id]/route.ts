import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth";
import { canModifyProject } from "@/lib/projects";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) return unauthorizedResponse();

    const { id } = await params;
    const comment = await prisma.comment.findUnique({
      where: { id },
      select: { issue: { select: { projectId: true } } },
    });
    if (!comment) {
      return NextResponse.json({ error: "Comment not found" }, { status: 404 });
    }
    if (!(await canModifyProject(currentUser, comment.issue.projectId))) {
      return NextResponse.json(
        { error: "You do not have access to this project" },
        { status: 403 }
      );
    }
    // Replies cascade via the schema's onDelete: Cascade
    await prisma.comment.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete comment" }, { status: 500 });
  }
}