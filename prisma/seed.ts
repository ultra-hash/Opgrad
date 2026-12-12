import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { randomUUID } from "crypto";
import { hashPassword } from "../src/lib/password";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  console.log("Seeding Opgrad database...");

  // All demo accounts use the password "password" (scrypt-hashed)
  const demoPassword = await hashPassword("password");

  // ─── Users ───────────────────────────────────────────────────────────────
  const admin = await prisma.user.upsert({
    where: { email: "admin@opgrad.dev" },
    update: { password: demoPassword },
    create: {
      id: randomUUID(),
      email: "admin@opgrad.dev",
      name: "Admin User",
      role: "ADMIN",
      password: demoPassword,
    },
  });

  const developer = await prisma.user.upsert({
    where: { email: "dev@opgrad.dev" },
    update: { password: demoPassword },
    create: {
      id: randomUUID(),
      email: "dev@opgrad.dev",
      name: "Dev User",
      role: "MEMBER",
      password: demoPassword,
    },
  });

  const designer = await prisma.user.upsert({
    where: { email: "designer@opgrad.dev" },
    update: { password: demoPassword },
    create: {
      id: randomUUID(),
      email: "designer@opgrad.dev",
      name: "Designer User",
      role: "MEMBER",
      password: demoPassword,
    },
  });

  // ─── Project ─────────────────────────────────────────────────────────────
  const project = await prisma.project.upsert({
    where: { key: "DEMO" },
    // The demo project is public so visitors can browse it; new projects
    // are private by default
    update: { visibility: "PUBLIC" },
    create: {
      id: randomUUID(),
      key: "DEMO",
      name: "Opgrad Demo",
      description: "A demo project showcasing Opgrad features.",
      icon: "🚀",
      leadId: admin.id,
      visibility: "PUBLIC",
    },
  });

  // ─── Project Members ─────────────────────────────────────────────────────
  await prisma.projectMember.createMany({
    data: [
      { projectId: project.id, userId: admin.id, role: "ADMIN" },
      { projectId: project.id, userId: developer.id, role: "DEVELOPER" },
      { projectId: project.id, userId: designer.id, role: "DESIGNER" },
    ],
    skipDuplicates: true,
  });

  // Default group — every project gets one when it is created
  let group = await prisma.group.findFirst({
    where: { projectId: project.id, isDefault: true },
  });
  if (!group) {
    group = await prisma.group.create({
      data: {
        projectId: project.id,
        name: `${project.name} Team`,
        description: "Default group for the project.",
        isDefault: true,
      },
    });
  }
  await prisma.groupMember.createMany({
    data: [admin.id, developer.id, designer.id].map((userId) => ({
      groupId: group!.id,
      userId,
    })),
    skipDuplicates: true,
  });

  // ─── Issues ──────────────────────────────────────────────────────────────
  const issues = [
    {
      displayId: "DEMO-1",
      type: "EPIC",
      title: "Core Platform",
      description: "Build the foundational platform features.",
      priority: "HIGH",
      status: "IN_PROGRESS",
      assigneeId: developer.id,
      storyPoints: 21,
      labels: ["platform", "core"],
      sortOrder: 1,
    },
    {
      displayId: "DEMO-2",
      type: "STORY",
      parentIssueId: "DEMO-1-placeholder", // Will be updated
      title: "User Authentication",
      description: "Implement login, register, and password reset flows.",
      priority: "HIGH",
      status: "DONE",
      assigneeId: developer.id,
      storyPoints: 8,
      labels: ["auth", "frontend"],
      release: "v1.0",
      sortOrder: 2,
    },
    {
      displayId: "DEMO-3",
      type: "STORY",
      parentIssueId: "DEMO-1-placeholder",
      title: "Project Management",
      description: "Create, edit, and manage projects.",
      priority: "MEDIUM",
      status: "IN_PROGRESS",
      assigneeId: developer.id,
      storyPoints: 13,
      labels: ["backend", "api"],
      sortOrder: 3,
    },
    {
      displayId: "DEMO-4",
      type: "BUG",
      title: "Login page flickers on mobile",
      description: "The login form content shifts when keyboard appears.",
      priority: "CRITICAL",
      status: "TO_DO",
      assigneeId: designer.id,
      labels: ["bug", "ui", "mobile"],
      release: "v1.1",
      sortOrder: 4,
    },
    {
      displayId: "DEMO-5",
      type: "TASK",
      title: "Design system documentation",
      description: "Document all UI components and usage guidelines.",
      priority: "LOW",
      status: "BACKLOG",
      assigneeId: designer.id,
      labels: ["design", "docs"],
      sortOrder: 5,
    },
    {
      displayId: "DEMO-6",
      type: "SUBTASK",
      parentIssueId: "DEMO-2-placeholder",
      title: "Implement login form",
      description: "Build the login form with validation.",
      priority: "HIGH",
      status: "DONE",
      assigneeId: developer.id,
      sortOrder: 6,
    },
    {
      displayId: "DEMO-7",
      type: "SUBTASK",
      parentIssueId: "DEMO-2-placeholder",
      title: "Add OAuth providers",
      description: "Integrate Google and GitHub OAuth.",
      priority: "MEDIUM",
      status: "TO_DO",
      assigneeId: developer.id,
      sortOrder: 7,
    },
  ];

  // First create issues without parent refs (upsert keeps the seed idempotent)
  const issueIds = new Map<string, string>();
  for (const issue of issues) {
    const saved = await prisma.issue.upsert({
      where: { displayId: issue.displayId },
      update: {
        projectId: project.id,
        type: issue.type as any,
        title: issue.title,
        description: issue.description,
        priority: issue.priority as any,
        status: issue.status as any,
        assigneeId: issue.assigneeId,
        labels: issue.labels,
        storyPoints: issue.storyPoints,
        sortOrder: issue.sortOrder,
      },
      create: {
        displayId: issue.displayId,
        projectId: project.id,
        type: issue.type as any,
        title: issue.title,
        description: issue.description,
        priority: issue.priority as any,
        status: issue.status as any,
        assigneeId: issue.assigneeId,
        labels: issue.labels,
        storyPoints: issue.storyPoints,
        sortOrder: issue.sortOrder,
        // Temporarily store parent display ID
        parentIssueId: undefined,
      },
    });
    issueIds.set(issue.displayId, saved.id);
  }

  // Now update parent issue references. The seed data encodes parents as
  // "<displayId>-placeholder"; resolve them to the real display id.
  for (const issue of issues) {
    if (issue.parentIssueId) {
      const parentId = issueIds.get(
        issue.parentIssueId.replace(/-placeholder$/, "")
      );
      if (parentId) {
        await prisma.issue.update({
          where: { displayId: issue.displayId },
          data: { parentIssueId: parentId },
        });
      }
    }
  }

  // ─── Releases ──────────────────────────────────────────────────────────
  // Releases are created up front; issues are then tagged with one of them.
  const releaseDefs = [
    { name: "v1.0", description: "Initial production release.", status: "RELEASED" as const, releasedAt: new Date("2026-01-15T00:00:00Z") },
    { name: "v1.1", description: null, status: "PLANNED" as const, releasedAt: null },
  ];
  const releaseIdByName = new Map<string, string>();
  for (const rel of releaseDefs) {
    const saved = await prisma.release.upsert({
      where: { projectId_name: { projectId: project.id, name: rel.name } },
      update: { description: rel.description, status: rel.status, releasedAt: rel.releasedAt },
      create: {
        projectId: project.id,
        name: rel.name,
        description: rel.description,
        status: rel.status,
        releasedAt: rel.releasedAt,
      },
    });
    releaseIdByName.set(rel.name, saved.id);
  }

  // Tag issues with their release (issue.release holds the release name)
  for (const issue of issues) {
    if (issue.release) {
      const releaseId = releaseIdByName.get(issue.release);
      if (releaseId) {
        await prisma.issue.update({
          where: { displayId: issue.displayId },
          data: { releaseId },
        });
      }
    }
  }

  // ─── Repositories ─────────────────────────────────────────────────
  // One GitHub repo owned by the DEMO project, one Forgejo repo linked in
  // (shared library). Issues are then tagged with one of them.
  const repoDefs = [
    {
      name: "opgrad-web",
      url: "https://github.com/opgrad/opgrad-web",
      provider: "GITHUB" as const,
      defaultBranch: "main",
      home: true,
    },
    {
      name: "opgrad-ui-kit",
      url: "https://forgejo.opgrad.dev/opgrad/ui-kit",
      provider: "FORGEJO" as const,
      defaultBranch: "main",
      home: false,
    },
  ];
  for (const repo of repoDefs) {
    const existing = await prisma.repository.findFirst({
      where: { name: repo.name },
      select: { id: true },
    });
    const repoId =
      existing?.id ??
      (
        await prisma.repository.create({
          data: {
            name: repo.name,
            url: repo.url,
            provider: repo.provider,
            defaultBranch: repo.defaultBranch,
            homeProjectId: repo.home ? project.id : null,
          },
          select: { id: true },
        })
      ).id;
    await prisma.projectRepository.createMany({
      data: { projectId: project.id, repositoryId: repoId, addedById: admin.id },
      skipDuplicates: true,
    });
  }

  // opgrad-web is the demo project's default repository
  const defaultRepo = await prisma.repository.findFirst({
    where: { name: "opgrad-web" },
    select: { id: true },
  });
  if (defaultRepo) {
    await prisma.project.update({
      where: { id: project.id },
      data: { defaultRepositoryId: defaultRepo.id },
    });
  }

  // Tag a couple of issues with their repository
  const repoTag = [
    { displayId: "DEMO-1", repo: "opgrad-web" },
    { displayId: "DEMO-3", repo: "opgrad-ui-kit" },
  ];
  for (const tag of repoTag) {
    const repo = await prisma.repository.findFirst({
      where: { name: tag.repo },
      select: { id: true },
    });
    const issueId = issueIds.get(tag.displayId);
    if (repo && issueId) {
      await prisma.issue.update({
        where: { id: issueId },
        data: { repositoryId: repo.id },
      });
    }
  }

  // ─── Sprint ──────────────────────────────────────────────────────────────
  const sprintName = "Sprint 1 — Foundation";
  let sprint = await prisma.sprint.findFirst({
    where: { projectId: project.id, name: sprintName },
  });
  if (!sprint) {
    sprint = await prisma.sprint.create({
      data: {
        name: sprintName,
        status: "ACTIVE",
        startDate: new Date(),
        endDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 2 weeks
        goal: "Set up auth, project CRUD, and issue board.",
        projectId: project.id,
        creatorId: admin.id,
      },
    });
  }

  // Link some issues to the sprint (skipDuplicates keeps re-runs safe)
  await prisma.sprintIssue.createMany({
    data: ["DEMO-3", "DEMO-4", "DEMO-5"]
      .map((displayId) => {
        const issueId = issueIds.get(displayId);
        return issueId ? { sprintId: sprint!.id, issueId, rank: Math.random() } : null;
      })
      .filter((d): d is { sprintId: string; issueId: string; rank: number } => d !== null),
    skipDuplicates: true,
  });

  // ─── Comments ────────────────────────────────────────────────────────────
  const comments = [
    {
      issueId: issueIds.get("DEMO-1")!,
      userId: admin.id,
      body: "This is the main epic for our platform. Let's make Opgrad even better than the original!",
    },
    {
      issueId: issueIds.get("DEMO-4")!,
      userId: designer.id,
      body: "I can reproduce this on Chrome mobile. Looks like a CSS positioning issue with the form container.",
    },
  ];

  for (const comment of comments) {
    const existing = await prisma.comment.findFirst({
      where: { issueId: comment.issueId, userId: comment.userId, body: comment.body },
      select: { id: true },
    });
    if (!existing) {
      await prisma.comment.create({ data: comment });
    }
  }

  console.log(`✅ Seeded ${issues.length} issues, 1 sprint, 2 comments, 2 repositories`);
  console.log("🔑 Demo credentials:");
  console.log("   admin@opgrad.dev / password");
  console.log("   dev@opgrad.dev / password");
  console.log("   designer@opgrad.dev / password");
  console.log("Seeding complete.");
}

main()
  .catch((e) => {
    console.error("Seeding error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
