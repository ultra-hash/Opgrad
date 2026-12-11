import { test, expect, type Page, type APIRequestContext } from "@playwright/test";
import { apiLogin, uiLogin } from "./helpers";

/** Auto-accept every confirm() dialog. */
function acceptDialogs(page: Page) {
  page.on("dialog", (dialog) => dialog.accept());
}

test.describe("Delete Issue", () => {
  test("should delete an issue from its detail page", async ({ page, request }) => {
    acceptDialogs(page);
    await apiLogin(request);
    await uiLogin(page);

    // Create a throwaway issue via the API
    const projects = await (await request.get("/api/projects")).json();
    const demo = projects.find((p: { key: string }) => p.key === "DEMO");
    expect(demo).toBeDefined();

    const title = `To Delete ${Date.now()}`;
    const created = await (
      await request.post("/api/issues", {
        data: { projectId: demo.id, title, type: "TASK" },
      })
    ).json();
    expect(created.displayId).toBeTruthy();

    // Open the issue and delete it
    await page.goto(`/issue/${created.displayId}`);
    await expect(
      page.getByRole("heading", { level: 1, name: title })
    ).toBeVisible();

    await page.getByRole("button", { name: /Delete Issue/i }).click();

    // Should redirect back to the project page
    await expect(page).toHaveURL(`/project/${demo.key}`);
    await expect(page.getByText(title)).toHaveCount(0);

    // Assert by title: displayIds can be reused by parallel tests after deletes
    const remaining = await (await request.get("/api/issues")).json();
    expect(remaining.find((i: { title: string }) => i.title === title)).toBeUndefined();
  });

  test("should keep the issue when the confirm dialog is dismissed", async ({
    page,
    request,
  }) => {
    page.on("dialog", (dialog) => dialog.dismiss());
    await apiLogin(request);

    const projects = await (await request.get("/api/projects")).json();
    const demo = projects.find((p: { key: string }) => p.key === "DEMO");
    const title = `Keep Me ${Date.now()}`;
    const created = await (
      await request.post("/api/issues", {
        data: { projectId: demo.id, title },
      })
    ).json();

    await page.goto(`/issue/${created.displayId}`);
    await page.getByRole("button", { name: /Delete Issue/i }).click();

    // Still on the issue page, issue untouched
    await expect(page).toHaveURL(`/issue/${created.displayId}`);
    const remaining = await (await request.get("/api/issues")).json();
    expect(remaining.find((i: { title: string }) => i.title === title)).toBeDefined();

    // Cleanup
    await request.delete(`/api/issues/${created.displayId}`);
  });
  test("should delete an issue from the project page issue list", async ({
    page,
    request,
  }) => {
    acceptDialogs(page);
    await apiLogin(request);
    await uiLogin(page);

    const projects = await (await request.get("/api/projects")).json();
    const demo = projects.find((p: { key: string }) => p.key === "DEMO");
    const title = `Row Delete ${Date.now()}`;
    const created = await (
      await request.post("/api/issues", {
        data: { projectId: demo.id, title },
      })
    ).json();

    await page.goto(`/project/${demo.key}`);
    const row = page.locator("tr", { has: page.getByText(title) });
    await row.getByRole("button", { name: `Delete ${created.displayId}` }).click();

    // Row disappears after refresh, no navigation away
    await expect(page).toHaveURL(`/project/${demo.key}`);
    await expect(page.getByText(title)).toHaveCount(0);

    const remaining = await (await request.get("/api/issues")).json();
    expect(remaining.find((i: { title: string }) => i.title === title)).toBeUndefined();
  });
});

test.describe("Delete Project", () => {
  async function createTestProject(request: APIRequestContext, name: string) {
    // Random suffix avoids key collisions between parallel test runs
    const key = `D${Date.now() % 100000}${Math.floor(Math.random() * 100)}`;
    const res = await request.post("/api/projects", {
      data: { key, name },
    });
    expect(res.ok()).toBeTruthy();
    return res.json() as Promise<{ id: string; key: string }>;
  }

  test("should delete a project from the project page", async ({ page, request }) => {
    acceptDialogs(page);
    await apiLogin(request);
    await uiLogin(page);
    const name = `Delete Me ${Date.now()}`;
    const project = await createTestProject(request, name);

    await page.goto(`/project/${project.key}`);
    await page.getByRole("button", { name: /Delete Project/i }).click();

    // Redirected to dashboard, project gone
    await expect(page).toHaveURL("/dashboard");
    await expect(page.getByRole("heading", { name })).toHaveCount(0);

    const projects = await (await request.get("/api/projects")).json();
    expect(projects.find((p: { key: string }) => p.key === project.key)).toBeUndefined();
  });

  test("should delete a project from the home page card", async ({ page, request }) => {
    acceptDialogs(page);
    await apiLogin(request);
    await uiLogin(page);
    const name = `Card Delete ${Date.now()}`;
    const project = await createTestProject(request, name);

    await page.goto("/dashboard");
    const card = page.locator("div.group", { has: page.getByRole("heading", { name }) });
    await card.getByRole("button", { name: `Delete ${name}` }).click();

    await expect(page.getByRole("heading", { name })).toHaveCount(0);

    const projects = await (await request.get("/api/projects")).json();
    expect(projects.find((p: { key: string }) => p.key === project.key)).toBeUndefined();
  });

  test("home card link still navigates to the project", async ({ page, request }) => {
    await apiLogin(request);
    // The throwaway project is private, so the home page must be browsed
    // by its creator rather than anonymously
    await uiLogin(page);
    const name = `Nav Check ${Date.now()}`;
    const project = await createTestProject(request, name);

    await page.goto("/dashboard");
    await page.getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(`/project/${project.key}`);

    // Cleanup
    await request.delete(`/api/projects/${project.id}`);
  });
});