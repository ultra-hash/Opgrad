import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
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
    include: {
      members: {
        include: { user: { select: { id: true, name: true } } },
        orderBy: { userId: "asc" },
      },
    },
  });

  if (!project) {
    notFound();
  }

  const members = project.members.map((m) => ({
    id: m.user.id,
    name: m.user.name,
  }));

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link href="/" className="hover:text-foreground">Projects</Link>
        <span>/</span>
        <Link href={`/project/${project.key}`} className="hover:text-foreground">
          {project.name}
        </Link>
        <span>/</span>
        <span className="text-foreground">New Issue</span>
      </div>

      <div className="mt-4 mb-8">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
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
      />
    </div>
  );
}