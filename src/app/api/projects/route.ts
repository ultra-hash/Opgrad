import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";

const createSchema = z.object({
  key: z.string().min(2).max(10).transform((s) => s.toUpperCase()),
  name: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  icon: z.string().max(50).optional(),
  leadId: z.string().uuid().optional(),
});

export async function GET() {
  try {
    const projects = await prisma.project.findMany({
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
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors }, { status: 400 });
    }

    const project = await prisma.project.create({
      data: parsed.data,
      include: { _count: { select: { issues: true } } },
    });

    return NextResponse.json(project, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create project" }, { status: 500 });
  }
}
