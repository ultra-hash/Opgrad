import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { ProjectSettingsForm } from "@/components/project-settings-form";
import { GroupsPanel } from "@/components/groups-panel";

interface PageProps {
  params: Promise<{ key: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { key } = await params;
  const project = await prisma.project.findUnique({ where: { key } });
  return {
    title: project ? `Settings — ${project.name}` : "Project Not Found",
  };
}

export default async function ProjectSettingsPage({ params }: PageProps) {
  const { key } = await params;
  const currentUser = await getCurrentUser();

  const project = await prisma.project.findUnique({
    where: { key },
    include: {
      groups: {
        orderBy: { createdAt: "asc" },
        include: {
          members: {
            include: { user: { select: { id: true, name: true } } },
          },
        },
      },
    },
  });

  if (!project) {
    notFound();
  }

  // Group members can be any user of the app
  const users = await prisma.user.findMany({
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <Link
        href={`/project/${project.key}`}
        className="text-sm text-muted-foreground hover:text-foreground"
      >
        ← {project.name}
      </Link>

      <div className="mt-4 mb-8">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Project Settings
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Manage the details and groups of{" "}
          <span className="font-mono">{project.key}</span>.
        </p>
      </div>

      <div className="space-y-6">
        {/* General */}
        <section className="rounded-lg border bg-card p-6">
          <h2 className="mb-4 text-lg font-semibold">General</h2>
          <ProjectSettingsForm
            projectId={project.id}
            projectKey={project.key}
            projectName={project.name}
            description={project.description}
            icon={project.icon}
            canEdit={!!currentUser}
          />
        </section>

        {/* Groups */}
        <section className="rounded-lg border bg-card p-6">
          <h2 className="mb-1 text-lg font-semibold">Groups</h2>
          <p className="mb-4 text-sm text-muted-foreground">
            Every project has a default group. Group membership is managed
            independently of project members.
          </p>
          <GroupsPanel
            groups={project.groups.map((group) => ({
              id: group.id,
              name: group.name,
              description: group.description,
              isDefault: group.isDefault,
              members: group.members.map((m) => ({
                id: m.user.id,
                name: m.user.name,
              })),
            }))}
            users={users}
            canEdit={!!currentUser}
          />
        </section>
      </div>
    </div>
  );
}