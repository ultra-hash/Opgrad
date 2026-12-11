import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth";
import { userCanManageProject } from "@/lib/projects";

const httpsUrl = z
  .string()
  .url()
  .refine((u) => u.startsWith("https://"), "URL must be https");

const createSchema = z.object({
  projectId: z.uuid(), // the project the repo is created for (becomes its home)
  name: z.string().min(1).max(100),
  url: httpsUrl,
  provider: z.enum(["GITHUB", "FORGEJO"]),
  defaultBranch: z.string().min(1).max(100).optional(),
});

/**
 * GET /api/repositories?projectId=xxx
 * Without projectId: every repository with its linked projects
 * (used by the "link an existing repo" picker).
 * With projectId: only the repositories linked to that project.
 */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId");

    const repositories = await prisma.repository.findMany({
      where: projectId ? { links: { some: { projectId } } } : undefined,
      include: {
        homeProject: { select: { id: true, key: true, name: true } },
        links: {
          include: { project: { select: { id: true, key: true, name: true } } },
        },
        _count: { select: { issues: true } },
      },
      orderBy: { name: "asc" },
    });

    return NextResponse.json(repositories);
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch repositories" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/repositories
 * Creates a repository owned (home) by a project and links it to that
 * project. Only the project lead or a site admin may do this.
 */
export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorizedResponse();

    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
    }

    if (!(await userCanManageProject(user.id, parsed.data.projectId))) {
      return NextResponse.json(
        { error: "Only the project lead or an admin can add repositories" },
        { status: 403 }
      );
    }

    const repository = await prisma.repository.create({
      data: {
        name: parsed.data.name,
        url: parsed.data.url,
        provider: parsed.data.provider,
        defaultBranch: parsed.data.defaultBranch ?? "main",
        homeProjectId: parsed.data.projectId,
        links: {
          create: { projectId: parsed.data.projectId, addedById: user.id },
        },
      },
      include: {
        homeProject: { select: { id: true, key: true, name: true } },
        _count: { select: { issues: true } },
      },
    });

    return NextResponse.json(repository, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Failed to create repository" },
      { status: 500 }
    );
  }
}