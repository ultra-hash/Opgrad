import { test, expect } from "@playwright/test";
import { apiLogin, uiLogin, ADMIN_EMAIL } from "./helpers";

// Default repository per project:
// - settings: star toggle + "Default" pill
// - new-issue form: pre-selected from the project default
// - API gates: default/tagged repo must be linked into the project

const stamp = Date.now() % 1000000;
const keyA = `DR${stamp}`;
const keyB = `DS${stamp}`;
const repoName = `dr-repo-${stamp}`;
const otherRepoName = `ds-repo-${stamp}`;

interface Ctx {
  projectAId: string;
  projectBId: string;
  repoAId: string;
  repoBId: string;
}

let ctx: Ctx;

test.describe("default repository", () => {
  // Shared project fixtures — keep the tests ordered
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async ({ request }) => {
  await apiLogin(request, ADMIN_EMAIL);

  const a = await (
    await request.post("/api/projects", {
      data: { key: keyA, name: `Default Repo A ${stamp}` },
    })
  ).json();
  const b = await (
    await request.post("/api/projects", {
      data: { key: keyB, name: `Default Repo B ${stamp}` },
    })
  ).json();

  const repoA = await (
    await request.post("/api/repositories", {
      data: {
        projectId: a.id,
        name: repoName,
        url: `https://github.com/e2e/${repoName}`,
        provider: "GITHUB",
      },
    })
  ).json();
  const repoB = await (
    await request.post("/api/repositories", {
      data: {
        projectId: b.id,
        name: otherRepoName,
        url: `https://github.com/e2e/${otherRepoName}`,
        provider: "GITHUB",
      },
    })
  ).json();

  ctx = { projectAId: a.id, projectBId: b.id, repoAId: repoA.id, repoBId: repoB.id };
});

  test.afterAll(async ({ request }) => {
    await apiLogin(request, ADMIN_EMAIL);
    if (!ctx) return;
    await request.delete(`/api/repositories/${ctx.repoAId}`);
    await request.delete(`/api/repositories/${ctx.repoBId}`);
    await request.delete(`/api/projects/${ctx.projectAId}`);
    await request.delete(`/api/projects/${ctx.projectBId}`);
  });

test("settings: star sets and clears the default repository", async ({ page }) => {
  await uiLogin(page, ADMIN_EMAIL);
  await page.goto(`/project/${keyA}/settings`);

  const star = page.getByRole("button", {
    name: `Set ${repoName} as default repository`,
  });
  await expect(star).toBeVisible();
  await star.click();
  await expect(page.getByTestId(`repository-default-${repoName}`)).toBeVisible();

  // Persists across reloads
  await page.reload();
  await expect(page.getByTestId(`repository-default-${repoName}`)).toBeVisible();

  // Toggling the star clears it
  await page
    .getByRole("button", { name: `Clear default repository for ${repoName}` })
    .click();
  await expect(page.getByTestId(`repository-default-${repoName}`)).toHaveCount(0);
});

test("new issue form pre-selects the default repository; issue can be retagged", async ({
  page,
  request,
}) => {
  await apiLogin(request, ADMIN_EMAIL);
  await request.put(`/api/projects/${ctx.projectAId}`, {
    data: { defaultRepositoryId: ctx.repoAId },
  });

  await uiLogin(page, ADMIN_EMAIL);
  await page.goto(`/project/${keyA}/new-issue`);

  // The repository select opens on the project default
  const repoTrigger = page.locator("#repositoryId");
  await expect(repoTrigger).toContainText(repoName);

  const title = `Default repo preselect ${stamp}`;
  await page.getByLabel(/Title/i).fill(title);
  await page.getByRole("button", { name: "Create Issue" }).click();
  await page.waitForURL(/\/issue\/.*/);

  // The created issue carries the repository tag
  const issues = await (await request.get(`/api/issues?projectId=${ctx.projectAId}`)).json();
  const created = issues.find((i: { title: string }) => i.title === title);
  expect(created).toBeTruthy();
  expect(created.repositoryId).toBe(ctx.repoAId);
  await expect(page.getByLabel(`Repository for ${created.displayId}`)).toContainText(
    repoName
  );

  // ...and can be changed later from the issue page
  await page.getByLabel(`Repository for ${created.displayId}`).click();
  await page.getByRole("option", { name: "No repository" }).click();
  await expect(page.getByLabel(`Repository for ${created.displayId}`)).toContainText(
    "No repository"
  );

  const after = await (
    await request.get(`/api/issues?projectId=${ctx.projectAId}`)
  ).json();
  const refetched = after.find((i: { title: string }) => i.title === title);
  expect(refetched.repositoryId).toBeNull();

  await request.delete(`/api/issues/${created.displayId}`);
});

test("API rejects unlinked repositories as default or issue tag", async ({ request }) => {
  await apiLogin(request, ADMIN_EMAIL);

  const badDefault = await request.put(`/api/projects/${ctx.projectAId}`, {
    data: { defaultRepositoryId: ctx.repoBId },
  });
  expect(badDefault.status()).toBe(400);

  const badTag = await request.post("/api/issues", {
    data: {
      projectId: ctx.projectAId,
      title: `Unlinked tag ${stamp}`,
      repositoryId: ctx.repoBId,
    },
  });
  expect(badTag.status()).toBe(400);

  // Unlinking the default repository clears it
  await request.put(`/api/projects/${ctx.projectAId}`, {
    data: { defaultRepositoryId: ctx.repoAId },
  });
  const unlink = await request.delete(
    `/api/repositories/${ctx.repoAId}/links/${ctx.projectAId}`
  );
  expect(unlink.ok()).toBeTruthy();
  const project = await (
    await request.get(`/api/projects/${ctx.projectAId}`)
  ).json();
  expect(project.defaultRepositoryId).toBeNull();
});});
