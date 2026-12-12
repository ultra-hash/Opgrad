import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { canViewProject, canModifyProject, getProjectMemberUsers } from "@/lib/projects";
import { NewIssueForm } from "@/components/new-issue-form";

interface PageProps {
  params: Promise<{ key: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { key } = await params;
  const project = await prisma.project.findUnique({ where: { key } });
  return {
    title: project ? `New Issue — ${project.name} (${project.key})` : "Issue Not Found",
  };
}

export default async function NewIssuePage({ params }: PageProps) {
  const { key } = await params;

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=/project/${key}/new-issue`);
  }

  const project = await prisma.project.findUnique({
    where: { key },
  });

  if (!project) {
    notFound();
  }

  // Private projects are only visible to their members and site admins
  if (!(await canViewProject(user, project.id))) {
    notFound();
  }

  // Creating issues requires project membership (or site admin); public and
  // organization viewers are read-only
  if (!(await canModifyProject(user, project.id))) {
    redirect(`/project/${key}`);
  }

  // Assignees must be members of this project; the reporter may be any user
  const [members, users] = await Promise.all([
    getProjectMemberUsers(project.id),
    prisma.user.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  // Existing issues in the project can serve as parents (tree structure)
  const parentCandidates = await prisma.issue.findMany({
    where: { projectId: project.id },
    select: { id: true, displayId: true, title: true, type: true },
    orderBy: { displayId: "asc" },
  });

  // Pre-created releases available for tagging (shipped/archived excluded)
  const releases = await prisma.release.findMany({
    where: { projectId: project.id, status: { in: ["PLANNED", "IN_PROGRESS"] } },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  // Repositories linked to the project — the default one is pre-selected
  const linkedRepositories = await prisma.projectRepository.findMany({
    where: { projectId: project.id },
    select: { repository: { select: { id: true, name: true, provider: true } } },
    orderBy: { addedAt: "asc" },
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link href="/dashboard" className="hover:text-foreground">Projects</Link>
        <span>/</span>
        <Link href={`/project/${project.key}`} className="hover:text-foreground">
          {project.name}
        </Link>
        <span>/</span>
        <span className="text-foreground">New Issue</span>
      </div>

      <div className="mt-4 mb-8">
        <h1 className="font-serif text-2xl font-medium tracking-[-0.02em] sm:text-3xl">
          Create New Issue
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Add an issue to{" "}
          <span className="font-medium text-foreground">{project.name}</span>. It
          will get the next ID in the{" "}
          <span className="font-mono">{project.key}</span> series.
        </p>
      </div>

      <NewIssueForm
        projectId={project.id}
        projectKey={project.key}
        members={members}
        users={users}
        currentUserId={user.id}
        parentCandidates={parentCandidates}
        releases={releases}
        repositories={linkedRepositories.map((l) => l.repository)}
        defaultRepositoryId={project.defaultRepositoryId}
      />
    </div>
  );
}