import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { visibleProjectFilter } from "@/lib/projects";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId");

    // Groups of private projects are only listed for members and admins
    const user = await getCurrentUser();
    const groups = await prisma.group.findMany({
      where: {
        ...(projectId ? { projectId } : {}),
        project: visibleProjectFilter(user),
      },
      include: {
        members: {
          include: { user: { select: { id: true, name: true } } },
        },
        _count: { select: { members: true } },
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json(groups);
  } catch {
    return NextResponse.json({ error: "Failed to fetch groups" }, { status: 500 });
  }
}