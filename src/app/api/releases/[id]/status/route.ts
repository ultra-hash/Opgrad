import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth";
import {
  isValidReleaseStatus,
  isValidTransition,
  userCanManageRelease,
} from "@/lib/releases";

const statusSchema = z.object({
  status: z.string(),
});

/**
 * PUT /api/releases/[id]/status
 *
 * The only way a release changes lifecycle state. Enforces:
 *  - project lead or site ADMIN only (403 otherwise)
 *  - a deterministic transition map PLANNED → IN_PROGRESS → RELEASED → CLOSED
 *  - at most one IN_PROGRESS release per project
 *  - every transition is written to ReleaseHistory (append-only)
 */
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorizedResponse();

    const { id } = await params;
    const body = await req.json();
    const parsed = statusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    if (!isValidReleaseStatus(parsed.data.status)) {
      return NextResponse.json(
        { error: `status must be one of: ${["PLANNED", "IN_PROGRESS", "RELEASED", "CLOSED"].join(", ")}` },
        { status: 400 }
      );
    }
    const target = parsed.data.status;

    const release = await prisma.release.findUnique({
      where: { id },
      select: { id: true, status: true, projectId: true },
    });
    if (!release) {
      return NextResponse.json({ error: "Release not found" }, { status: 404 });
    }

    if (!(await userCanManageRelease(user.id, release.projectId))) {
      return NextResponse.json(
        { error: "Only the project lead can manage release lifecycle" },
        { status: 403 }
      );
    }

    if (!isValidTransition(release.status, target)) {
      return NextResponse.json(
        {
          error: `Cannot move a release from ${release.status} to ${target}`,
        },
        { status: 409 }
      );
    }

    // Deterministic: a project has at most one release in flight
    if (target === "IN_PROGRESS") {
      const inFlight = await prisma.release.findFirst({
        where: {
          projectId: release.projectId,
          status: "IN_PROGRESS",
          id: { not: release.id },
        },
        select: { name: true },
      });
      if (inFlight) {
        return NextResponse.json(
          {
            error: `Release ${inFlight.name} is already in progress; finish it before starting another`,
          },
          { status: 409 }
        );
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.release.update({
        where: { id: release.id },
        data: {
          status: target,
          // Cutting stamps the release timestamp; going back to PLANNED clears it
          ...(target === "RELEASED"
            ? { releasedAt: new Date() }
            : target === "PLANNED"
              ? { releasedAt: null }
              : {}),
        },
        include: { _count: { select: { issues: true } } },
      });
      await tx.releaseHistory.create({
        data: {
          releaseId: release.id,
          userId: user.id,
          field: "status",
          oldValue: release.status,
          newValue: target,
        },
      });
      return row;
    });

    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Failed to change release status" }, { status: 500 });
  }
}