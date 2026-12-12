import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth";
import { canViewProject, canModifyProject } from "@/lib/projects";

// Metadata edits only — lifecycle changes go through PUT /api/releases/[id]/status
const updateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).nullable().optional(),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const release = await prisma.release.findUnique({
      where: { id },
      include: { _count: { select: { issues: true } } },
    });
    if (!release) {
      return NextResponse.json({ error: "Release not found" }, { status: 404 });
    }
    // Releases of private projects are hidden from non-members
    const user = await getCurrentUser();
    if (!(await canViewProject(user, release.projectId))) {
      return NextResponse.json({ error: "Release not found" }, { status: 404 });
    }
    return NextResponse.json(release);
  } catch {
    return NextResponse.json({ error: "Failed to fetch release" }, { status: 500 });
  }
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorizedResponse();

    const { id } = await params;
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
    }

    const existing = await prisma.release.findUnique({
      where: { id },
      select: { status: true, projectId: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Release not found" }, { status: 404 });
    }
    if (!(await canModifyProject(user, existing.projectId))) {
      return NextResponse.json(
        { error: "You do not have access to this project" },
        { status: 403 }
      );
    }
    // Released and closed releases are frozen for compliance
    if (existing.status === "RELEASED" || existing.status === "CLOSED") {
      return NextResponse.json(
        {
          error: `A ${existing.status.toLowerCase()} release cannot be edited`,
        },
        { status: 409 }
      );
    }

    try {
      const release = await prisma.release.update({
        where: { id },
        data: parsed.data,
        include: { _count: { select: { issues: true } } },
      });
      return NextResponse.json(release);
    } catch (err) {
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? (err as { code?: string }).code
          : undefined;
      if (code === "P2025") {
        return NextResponse.json({ error: "Release not found" }, { status: 404 });
      }
      if (code === "P2002") {
        return NextResponse.json(
          { error: "A release with this name already exists in this project" },
          { status: 409 }
        );
      }
      throw err;
    }
  } catch {
    return NextResponse.json({ error: "Failed to update release" }, { status: 500 });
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

    const existing = await prisma.release.findUnique({
      where: { id },
      select: { status: true, projectId: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Release not found" }, { status: 404 });
    }
    if (!(await canModifyProject(user, existing.projectId))) {
      return NextResponse.json(
        { error: "You do not have access to this project" },
        { status: 403 }
      );
    }
    // Only planned releases may be deleted; anything shipped must be kept
    // for traceability (archive it with CLOSED instead)
    if (existing.status !== "PLANNED") {
      return NextResponse.json(
        {
          error: `Only planned releases can be deleted; this one is ${existing.status.toLowerCase()}. Close it instead.`,
        },
        { status: 409 }
      );
    }

    try {
      // Tagged issues survive; they simply lose their release tag
      await prisma.release.delete({ where: { id } });
    } catch (err) {
      const isNotFound =
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        (err as { code?: string }).code === "P2025";
      if (isNotFound) {
        return NextResponse.json({ error: "Release not found" }, { status: 404 });
      }
      throw err;
    }
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete release" }, { status: 500 });
  }
}