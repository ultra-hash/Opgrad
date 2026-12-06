import { PrismaClient } from "@prisma/client";
import { randomUUID } from "crypto";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding OpenJira database...");

  // ─── Users ───────────────────────────────────────────────────────────────
  const admin = await prisma.user.upsert({
    where: { email: "admin@openjira.dev" },
    update: {},
    create: {
      id: randomUUID(),
      email: "admin@openjira.dev",
      name: "Admin User",
      role: "ADMIN",
      password: "hashed_admin_password", // In production, hash with bcrypt
    },
  });

  const developer = await prisma.user.upsert({
    where: { email: "dev@openjira.dev" },
    update: {},
    create: {
      id: randomUUID(),
      email: "dev@openjira.dev",
      name: "Dev User",
      role: "MEMBER",
      password: "hashed_dev_password",
    },
  });

  const designer = await prisma.user.upsert({
    where: { email: "designer@openjira.dev" },
    update: {},
    create: {
      id: randomUUID(),
      email: "designer@openjira.dev",
      name: "Designer User",
      role: "MEMBER",
      password: "hashed_designer_password",
    },
  });

  // ─── Project ─────────────────────────────────────────────────────────────
  const project = await prisma.project.upsert({
    where: { key: "DEMO" },
    update: {},
    create: {
      id: randomUUID(),
      key: "DEMO",
      name: "OpenJira Demo",
      description: "A demo project showcasing OpenJira features.",
      icon: "🚀",
      leadId: admin.id,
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

  // First create issues without parent refs
  const issueIds = new Map<string, string>();
  for (const issue of issues) {
    const created = await prisma.issue.create({
      data: {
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
    issueIds.set(issue.displayId, created.id);
  }

  // Now update parent issue references
  for (const issue of issues) {
    if (issue.parentIssueId) {
      const parentId = issueIds.get(issue.parentIssueId);
      if (parentId) {
        await prisma.issue.update({
          where: { displayId: issue.displayId },
          data: { parentIssueId: parentId },
        });
      }
    }
  }

  // ─── Sprint ──────────────────────────────────────────────────────────────
  const sprint = await prisma.sprint.create({
    data: {
      name: "Sprint 1 — Foundation",
      status: "ACTIVE",
      startDate: new Date(),
      endDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 2 weeks
      goal: "Set up auth, project CRUD, and issue board.",
      projectId: project.id,
      creatorId: admin.id,
    },
  });

  // Link some issues to the sprint
  for (const displayId of ["DEMO-3", "DEMO-4", "DEMO-5"]) {
    const issueId = issueIds.get(displayId);
    if (issueId) {
      await prisma.sprintIssue.create({
        data: { sprintId: sprint.id, issueId, rank: Math.random() },
      });
    }
  }

  // ─── Comments ────────────────────────────────────────────────────────────
  await prisma.comment.create({
    data: {
      issueId: issueIds.get("DEMO-1")!,
      userId: admin.id,
      body: "This is the main epic for our platform. Let's make OpenJira even better than the original!",
    },
  });

  await prisma.comment.create({
    data: {
      issueId: issueIds.get("DEMO-4")!,
      userId: designer.id,
      body: "I can reproduce this on Chrome mobile. Looks like a CSS positioning issue with the form container.",
    },
  });

  console.log(`✅ Seeded ${issues.length} issues, 1 sprint, 2 comments`);
  console.log("🔑 Demo credentials:");
  console.log("   admin@openjira.dev / password");
  console.log("   dev@openjira.dev / password");
  console.log("   designer@openjira.dev / password");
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
