import { NextResponse } from "next/server";
import prisma from "@/lib/db";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId");

    const groups = await prisma.group.findMany({
      where: projectId ? { projectId } : undefined,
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