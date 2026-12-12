import { notFound } from "next/navigation";
import Link from "next/link";
import { TrashIcon } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { canViewProject, canModifyProject } from "@/lib/projects";
import { DeleteButton } from "@/components/delete-button";
import { ProjectSettingsForm } from "@/components/project-settings-form";
import { GroupsPanel } from "@/components/groups-panel";
import { RepositoriesPanel } from "@/components/repositories-panel";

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
      _count: { select: { issues: true } },
    },
  });

  if (!project) {
    notFound();
  }

  // Private projects are only visible to their members and site admins
  if (!(await canViewProject(currentUser, project.id))) {
    notFound();
  }

  // Group members can be any user of the app
  const users = await prisma.user.findMany({
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  // Repositories linked to this project, plus every repo for the link picker
  const [linkedRepositories, allRepositories] = await Promise.all([
    prisma.repository.findMany({
      where: { links: { some: { projectId: project.id } } },
      include: {
        homeProject: { select: { key: true } },
        _count: { select: { issues: true } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.repository.findMany({
      include: {
        homeProject: { select: { key: true } },
        links: { select: { project: { select: { key: true } } } },
      },
      orderBy: { name: "asc" },
    }),
  ]);

  const canManage =
    !!currentUser &&
    (project.leadId === currentUser.id || currentUser.role === "ADMIN");
  // Members (and admins) may edit project content such as group membership;
  // public/organization viewers are read-only
  const canModify = await canModifyProject(currentUser, project.id);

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
        <h1 className="font-serif text-2xl font-medium tracking-[-0.02em] sm:text-3xl">
          Project Settings
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Manage the details and groups of{" "}
          <span className="font-mono">{project.key}</span>.
        </p>
      </div>

      <div className="space-y-6">
        {/* General */}
        <section className="rounded-xl border bg-card p-6">
          <h2 className="mb-4 text-lg font-semibold">General</h2>
          <ProjectSettingsForm
            projectId={project.id}
            projectKey={project.key}
            projectName={project.name}
            description={project.description}
            icon={project.icon}
            visibility={project.visibility}
            canEdit={canManage}
          />
        </section>

        {/* Groups */}
        <section className="rounded-xl border bg-card p-6">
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
            canEdit={canModify}
          />
        </section>

        {/* Repositories */}
        <section className="rounded-xl border bg-card p-6">
          <h2 className="mb-1 text-lg font-semibold">Repositories</h2>
          <p className="mb-4 text-sm text-muted-foreground">
            Source code repositories for this project. A repository can belong
            to another project and be linked here for shared work. Mark one as
            the default to pre-select it when creating issues.
          </p>
          <RepositoriesPanel
            projectId={project.id}
            projectKey={project.key}
            repositories={linkedRepositories.map((repo) => ({
              id: repo.id,
              name: repo.name,
              url: repo.url,
              provider: repo.provider,
              defaultBranch: repo.defaultBranch,
              issueCount: repo._count.issues,
              homeProjectKey: repo.homeProject?.key ?? null,
            }))}
            allRepositories={allRepositories.map((repo) => ({
              id: repo.id,
              name: repo.name,
              provider: repo.provider,
              url: repo.url,
              linkedProjectKeys: repo.links.map((l) => l.project.key),
              homeProjectKey: repo.homeProject?.key ?? null,
            }))}
            defaultRepositoryId={project.defaultRepositoryId}
            canManage={canManage}
          />
        </section>

        {/* Danger zone — deleting the project requires manage access */}
        {canManage && (
          <section className="rounded-xl border border-danger/20 p-6">
            <h2 className="mb-1 text-lg font-semibold text-danger">
              Danger Zone
            </h2>
            <p className="mb-4 text-sm text-muted-foreground">
              Deleting a project permanently removes it and all of its{" "}
              {project._count.issues} issues, sprints, boards, and comments.
            </p>
            <DeleteButton
              endpoint={`/api/projects/${project.id}`}
              confirmMessage={`Delete project "${project.name}" (${project.key})?\n\nThis permanently deletes the project and all of its ${project._count.issues} issues, sprints, and boards. This cannot be undone.`}
              label="Delete Project"
              successRedirect="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-md border border-danger/30 px-3.5 py-1.5 text-sm font-medium text-danger transition-colors hover:bg-danger-soft disabled:opacity-50"
            >
              <TrashIcon className="h-4 w-4" aria-hidden />
              Delete Project
            </DeleteButton>
          </section>
        )}
      </div>
    </div>
  );
}