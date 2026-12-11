import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { canViewProject } from "@/lib/projects";
import { ReleasesPanel } from "@/components/releases-panel";

interface PageProps {
  params: Promise<{ key: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { key } = await params;
  const project = await prisma.project.findUnique({ where: { key } });
  return {
    title: project ? `Releases — ${project.name}` : "Project Not Found",
  };
}

export default async function ReleasesPage({ params }: PageProps) {
  const { key } = await params;
  const currentUser = await getCurrentUser();

  const project = await prisma.project.findUnique({
    where: { key },
    select: {
      id: true,
      key: true,
      name: true,
      leadId: true,
      releases: {
        orderBy: [{ releasedAt: { sort: "desc", nulls: "last" } }, { name: "asc" }],
        include: { _count: { select: { issues: true } } },
      },
    },
  });

  if (!project) {
    notFound();
  }

  // Private projects are only visible to their members and site admins
  if (!(await canViewProject(currentUser, project.id))) {
    notFound();
  }

  // Only the project lead (or a site admin) may run the release lifecycle
  const canManage =
    !!currentUser &&
    (currentUser.id === project.leadId || currentUser.role === "ADMIN");

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <Link
        href={`/project/${project.key}`}
        className="text-sm text-muted-foreground hover:text-foreground"
      >
        ← {project.name}
      </Link>

      <div className="mt-4 mb-6">
        <h1 className="font-serif text-2xl font-medium tracking-[-0.02em] sm:text-3xl">Releases</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Create releases up front, then tag issues with them. Click a release
          to see its tasks.
        </p>
      </div>

      <ReleasesPanel
        projectId={project.id}
        projectKey={project.key}
        releases={project.releases.map((release) => ({
          id: release.id,
          name: release.name,
          description: release.description,
          status: release.status,
          releasedAt: release.releasedAt ? release.releasedAt.toISOString() : null,
          issueCount: release._count.issues,
        }))}
        canEdit={!!currentUser}
        canManage={canManage}
      />
    </div>
  );
}