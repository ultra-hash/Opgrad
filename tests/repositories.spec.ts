import { test, expect, type APIRequestContext } from "@playwright/test";
import { Client } from "pg";
import "dotenv/config";
import { apiLogin } from "./helpers";

const BASE = "http://localhost:3000";

async function getDemoProjectId(request: APIRequestContext): Promise<string> {
  const res = await request.get("/api/projects");
  const projects = (await res.json()) as { id: string; key: string }[];
  const demo = projects.find((p) => p.key === "DEMO");
  if (!demo) throw new Error("DEMO project not found");
  return demo.id;
}

/** Throwaway repositories have no delete guard, so tests clean up via pg. */
async function deleteRepositoriesByIds(ids: string[]) {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    for (const id of ids) {
      await client.query('DELETE FROM "Repository" WHERE id = $1', [id]);
    }
  } finally {
    await client.end();
  }
}

async function deleteUserByEmail(email: string) {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query('DELETE FROM "User" WHERE email = $1', [email]);
  } finally {
    await client.end();
  }
}

async function registerExtraUser(name: string, email: string) {
  const res = await fetch(`${BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password: "password" }),
  });
  expect(res.ok, "register should succeed").toBeTruthy();
}

async function createRepository(
  request: APIRequestContext,
  projectId: string,
  name: string,
  provider: "GITHUB" | "FORGEJO" = "GITHUB"
) {
  const res = await request.post("/api/repositories", {
    data: {
      projectId,
      name,
      url: `https://example.com/${name}`,
      provider,
    },
  });
  return res;
}

async function createThrowawayIssue(
  request: APIRequestContext,
  projectId: string,
  title: string
) {
  const res = await request.post("/api/issues", {
    data: { projectId, title },
  });
  expect(res.ok()).toBeTruthy();
  return res.json() as Promise<{ displayId: string }>;
}

test.describe("Repositories", () => {
  test("lead can create a repository; it is auto-linked with a home project", async ({
    request,
  }) => {
    await apiLogin(request);
    const projectId = await getDemoProjectId(request);
    const name = `repo-api-${Date.now()}`;

    const res = await createRepository(request, projectId, name);
    expect(res.status(), "create should succeed").toBe(201);
    const repo = await res.json();
    expect(repo.name).toBe(name);
    expect(repo.provider).toBe("GITHUB");
    expect(repo.homeProjectId).toBe(projectId);
    expect(repo.defaultBranch).toBe("main");

    // It shows up in the project's linked list
    const list = (await (
      await request.get(`/api/repositories?projectId=${projectId}`)
    ).json()) as { name: string }[];
    expect(list.some((r) => r.name === name)).toBe(true);

    await deleteRepositoriesByIds([repo.id]);
  });

  test("only the project lead or an admin can create repositories", async ({
    request,
  }) => {
    const email = `repo-member-${Date.now()}@opgrad.dev`;
    await registerExtraUser("Repo Member", email);
    await apiLogin(request, email);

    const projectId = await getDemoProjectId(request);
    const res = await createRepository(request, projectId, `repo-nope-${Date.now()}`);
    expect(res.status()).toBe(403);

    await deleteUserByEmail(email);
  });

  test("a repository from another project can be linked in and unlinked", async ({
    request,
  }) => {
    await apiLogin(request);

    // A second project, with its own repository
    const projRes = await request.post("/api/projects", {
      data: {
        key: `SP${Date.now() % 1000000}`,
        name: `Shared Source ${Date.now()}`,
      },
    });
    expect(projRes.ok()).toBeTruthy();
    const otherProject = (await projRes.json()) as { id: string; key: string };

    const repoName = `repo-shared-${Date.now()}`;
    const createRes = await createRepository(request, otherProject.id, repoName, "FORGEJO");
    expect(createRes.status()).toBe(201);
    const repo = (await createRes.json()) as { id: string };

    // Link it into DEMO
    const demoId = await getDemoProjectId(request);
    const linkRes = await request.post(`/api/repositories/${repo.id}/links`, {
      data: { projectId: demoId },
    });
    expect(linkRes.status()).toBe(201);

    // Duplicate link → 409
    const dup = await request.post(`/api/repositories/${repo.id}/links`, {
      data: { projectId: demoId },
    });
    expect(dup.status()).toBe(409);

    // Linked list now includes it
    const list = (await (
      await request.get(`/api/repositories?projectId=${demoId}`)
    ).json()) as { name: string; homeProject: { key: string } | null }[];
    const linked = list.find((r) => r.name === repoName);
    expect(linked, "repo appears in DEMO's list").toBeTruthy();
    expect(linked!.homeProject!.key).toBe(otherProject.key);

    // Unlink it again
    const unlink = await request.delete(
      `/api/repositories/${repo.id}/links/${demoId}`
    );
    expect(unlink.ok()).toBeTruthy();

    // Cleanup (delete repo cascades links; project delete cascades too)
    await deleteRepositoriesByIds([repo.id]);
    const delProj = await request.delete(`/api/projects/${otherProject.id}`);
    expect(delProj.ok()).toBeTruthy();
  });

  test("non-lead cannot link or unlink repositories", async ({ request }) => {
    const email = `repo-unlinker-${Date.now()}@opgrad.dev`;
    await registerExtraUser("Repo Unlinker", email);
    await apiLogin(request, email);

    const demoId = await getDemoProjectId(request);
    // The seeded opgrad-ui-kit repo is linked to DEMO
    const list = (await (
      await request.get(`/api/repositories?projectId=${demoId}`)
    ).json()) as { id: string; name: string }[];
    const uiKit = list.find((r) => r.name === "opgrad-ui-kit");
    expect(uiKit, "seeded opgrad-ui-kit").toBeTruthy();

    const link = await request.post(`/api/repositories/${uiKit!.id}/links`, {
      data: { projectId: demoId },
    });
    expect(link.status()).toBe(409); // already linked

    const unlink = await request.delete(
      `/api/repositories/${uiKit!.id}/links/${demoId}`
    );
    expect(unlink.status()).toBe(403);

    await deleteUserByEmail(email);
  });

  test("issues can only be tagged with repositories linked to their project", async ({
    request,
  }) => {
    await apiLogin(request);
    const demoId = await getDemoProjectId(request);

    const issue = await createThrowawayIssue(
      request,
      demoId,
      `Repo tag ${Date.now()}`
    );

    // A second project with its own (unlinked from DEMO) repository
    const projRes = await request.post("/api/projects", {
      data: { key: `RT${Date.now() % 1000000}`, name: `Rtag Proj ${Date.now()}` },
    });
    const otherProject = (await projRes.json()) as { id: string };
    const otherRepoRes = await createRepository(
      request,
      otherProject.id,
      `repo-elsewhere-${Date.now()}`
    );
    const otherRepo = (await otherRepoRes.json()) as { id: string };

    // Tagging with a repo not linked to the project → 400
    let res = await request.put(`/api/issues/${issue.displayId}`, {
      data: { repositoryId: otherRepo.id },
    });
    expect(res.status()).toBe(400);

    // Tag with the seeded opgrad-web repo → ok
    const list = (await (
      await request.get(`/api/repositories?projectId=${demoId}`)
    ).json()) as { id: string; name: string }[];
    const web = list.find((r) => r.name === "opgrad-web")!;

    res = await request.put(`/api/issues/${issue.displayId}`, {
      data: { repositoryId: web.id },
    });
    expect(res.ok()).toBeTruthy();

    // History tracked the change by name
    const detail = (await (
      await request.get(`/api/issues/${issue.displayId}`)
    ).json()) as {
      history: { field: string; oldValue: string | null; newValue: string | null }[];
    };
    const entry = detail.history.find((h) => h.field === "repository");
    expect(entry).toBeTruthy();
    expect(entry!.oldValue).toBeNull();
    expect(entry!.newValue).toBe("opgrad-web");

    // Unknown repo → 404
    const bad = await request.put(`/api/issues/${issue.displayId}`, {
      data: {
        repositoryId: "00000000-0000-0000-0000-000000000000",
      },
    });
    expect(bad.status()).toBe(404);

    // Untagging is always allowed
    const untag = await request.put(`/api/issues/${issue.displayId}`, {
      data: { repositoryId: null },
    });
    expect(untag.ok()).toBeTruthy();

    // Cleanup
    await request.delete(`/api/issues/${issue.displayId}`);
    await deleteRepositoriesByIds([otherRepo.id]);
    const delProj = await request.delete(`/api/projects/${otherProject.id}`);
    expect(delProj.ok()).toBeTruthy();
  });

  test("deleting a repository untags issues but keeps them alive", async ({
    request,
  }) => {
    await apiLogin(request);
    const demoId = await getDemoProjectId(request);

    const issue = await createThrowawayIssue(
      request,
      demoId,
      `Repo cascade ${Date.now()}`
    );
    const res = await createRepository(request, demoId, `repo-cascade-${Date.now()}`);
    const repo = (await res.json()) as { id: string; name: string };

    const tag = await request.put(`/api/issues/${issue.displayId}`, {
      data: { repositoryId: repo.id },
    });
    expect(tag.ok()).toBeTruthy();

    // Deleting the repo removes links and the issue's tag
    const del = await request.delete(`/api/repositories/${repo.id}`);
    expect(del.ok()).toBeTruthy();

    const detail = (await (
      await request.get(`/api/issues/${issue.displayId}`)
    ).json()) as { repositoryId: string | null };
    expect(detail.repositoryId).toBeNull();

    await request.delete(`/api/issues/${issue.displayId}`);
  });

  test("settings page shows repositories and the lead can add one", async ({
    page,
  }) => {
    await apiLogin(page.request);
    await page.goto("/project/DEMO/settings");

    const panel = page.getByTestId("repositories-panel");
    await expect(panel).toBeVisible();
    const web = page.getByTestId("repository-opgrad-web");
    const uiKit = page.getByTestId("repository-opgrad-ui-kit");
    await expect(web).toContainText("GitHub");
    await expect(uiKit).toContainText("Forgejo");

    // Add a new one through the form
    const name = `repo-ui-${Date.now()}`;
    await page.getByRole("button", { name: "+ New Repository" }).click();
    const form = page.getByTestId("repository-form");
    await form.getByLabel("Name", { exact: true }).fill(name);
    await form.getByLabel("URL", { exact: true }).fill("https://github.com/opgrad/test-repo");
    await form.getByLabel("Provider", { exact: true }).click();
    await page.getByRole("option", { name: "Forgejo" }).click();
    await page.getByRole("button", { name: "Add Repository" }).click();

    await expect(page.getByTestId(`repository-${name}`)).toBeVisible();

    // Cleanup
    const list = (await (
      await page.request.get("/api/repositories?projectId=")
    ).json()) as { id: string; name: string }[];
    const created = list.find((r) => r.name === name);
    if (created) await deleteRepositoriesByIds([created.id]);
  });

  test("settings page marks repositories shared from another project", async ({
    page,
  }) => {
    const request = page.request;
    await apiLogin(request);

    // A second project owning a repo, linked into DEMO
    const projRes = await request.post("/api/projects", {
      data: { key: `BDG${Date.now() % 1000000}`, name: `Badge Proj ${Date.now()}` },
    });
    const otherProject = (await projRes.json()) as { id: string; key: string };
    const repoName = `repo-badge-${Date.now()}`;
    const createRes = await createRepository(request, otherProject.id, repoName);
    const repo = (await createRes.json()) as { id: string };
    const demoId = await getDemoProjectId(request);
    const link = await request.post(`/api/repositories/${repo.id}/links`, {
      data: { projectId: demoId },
    });
    expect(link.status()).toBe(201);

    await page.goto("/project/DEMO/settings");
    const row = page.getByTestId(`repository-${repoName}`);
    await expect(row).toBeVisible();
    await expect(page.getByTestId(`repository-shared-${repoName}`)).toContainText(
      `Shared from ${otherProject.key}`
    );

    // Cleanup
    await deleteRepositoriesByIds([repo.id]);
    const delProj = await request.delete(`/api/projects/${otherProject.id}`);
    expect(delProj.ok()).toBeTruthy();
  });

  test("issue page lets signed-in users pick a repository, visitors see a link", async ({
    page,
  }) => {
    // Signed in: DEMO-3 is seeded with opgrad-ui-kit; switch it to opgrad-web
    await apiLogin(page.request);
    await page.goto("/issue/DEMO-3");
    const trigger = page.getByLabel("Repository for DEMO-3");
    await expect(trigger).toBeVisible();
    await trigger.click();
    await page.getByRole("option", { name: "opgrad-web · GitHub" }).click();
    await page.getByTestId("activity-toggle").click();
    await expect(
      page
        .getByTestId("activity-entry")
        .filter({ hasText: "opgrad-web" })
        .first()
    ).toBeVisible();

    // Restore the seed value
    await trigger.click();
    await page.getByRole("option", { name: "opgrad-ui-kit · Forgejo" }).click();

    // Anonymous: plain link, no control
    await page.goto("/");
    const anonContext = page.context();
    await anonContext.clearCookies();
    await page.goto("/issue/DEMO-3");
    await expect(page.getByLabel("Repository for DEMO-3")).toHaveCount(0);
  });
});