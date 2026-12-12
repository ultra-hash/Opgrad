import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth";
import { visibleProjectFilter } from "@/lib/projects";
import { isProjectIconKey } from "@/components/project-icon";

const createSchema = z.object({
  key: z.string().min(2).max(10).transform((s) => s.toUpperCase()),
  name: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  icon: z
    .string()
    .max(50)
    .refine(isProjectIconKey, "Icon must be one of the available project icons")
    .optional(),
  leadId: z.uuid().optional(),
});

export async function GET() {
  try {
    // Private projects are only listed for their members and site admins
    const user = await getCurrentUser();
    const projects = await prisma.project.findMany({
      where: visibleProjectFilter(user),
      include: {
        lead: { select: { name: true } },
        _count: { select: { issues: true } },
      },
      orderBy: { updatedAt: "desc" },
    });
    return NextResponse.json(projects);
  } catch {
    return NextResponse.json({ error: "Failed to fetch projects" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorizedResponse();

    // Only site admins may create projects
    if (user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only administrators can create projects" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
    }

    const project = await prisma.$transaction(async (tx) => {
      const created = await tx.project.create({
        data: parsed.data,
      });
      // Every project gets its own default group. The lead (or the
      // creator, when no lead was given) starts out as its first member.
      await tx.group.create({
        data: {
          projectId: created.id,
          name: `${created.name} Team`,
          isDefault: true,
          members: { create: { userId: parsed.data.leadId ?? user.id } },
        },
      });
      return tx.project.findUniqueOrThrow({
        where: { id: created.id },
        include: {
          _count: { select: { issues: true } },
          groups: {
            include: { _count: { select: { members: true } } },
          },
        },
      });
    });

    return NextResponse.json(project, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create project" }, { status: 500 });
  }
}
