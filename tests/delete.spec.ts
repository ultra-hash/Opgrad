import { test, expect, type APIRequestContext, type Page } from "@playwright/test";
import { apiLogin, uiLogin } from "./helpers";

/** Open the kebab options menu and pick the delete action */
async function openDeleteMenu(page: Page) {
  await page.getByTestId("issue-options-trigger").click();
  await page.getByTestId("menu-delete-issue").click();
}

test.describe("Delete Issue", () => {
  test("should delete an issue from its detail page", async ({ page, request }) => {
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

    await openDeleteMenu(page);
    await page.getByTestId("confirm-dialog-action").click();

    // Should redirect back to the project page; the client-side push can
    // lag behind the DELETE under parallel dev-server load
    await page.waitForURL(`**/project/${demo.key}`, { timeout: 15000 });
    await expect(page.getByText(title)).toHaveCount(0);

    // Assert by title: displayIds can be reused by parallel tests after deletes
    const remaining = await (await request.get("/api/issues")).json();
    expect(remaining.find((i: { title: string }) => i.title === title)).toBeUndefined();
  });

  test("should keep the issue when the confirm dialog is dismissed", async ({
    page,
    request,
  }) => {
    await apiLogin(request);
    // The danger zone is only rendered for signed-in users
    await uiLogin(page);

    const projects = await (await request.get("/api/projects")).json();
    const demo = projects.find((p: { key: string }) => p.key === "DEMO");
    const title = `Keep Me ${Date.now()}`;
    const created = await (
      await request.post("/api/issues", {
        data: { projectId: demo.id, title },
      })
    ).json();

    await page.goto(`/issue/${created.displayId}`);
    await openDeleteMenu(page);
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Cancel" })
      .click();

    // Still on the issue page, issue untouched
    await expect(page).toHaveURL(`/issue/${created.displayId}`);
    const remaining = await (await request.get("/api/issues")).json();
    expect(remaining.find((i: { title: string }) => i.title === title)).toBeDefined();

    // Cleanup
    await request.delete(`/api/issues/${created.displayId}`);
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

  test("should delete a project from the project settings page", async ({ page, request }) => {
    await apiLogin(request);
    await uiLogin(page);
    const name = `Delete Me ${Date.now()}`;
    const project = await createTestProject(request, name);

    await page.goto(`/project/${project.key}/settings`);
    await page.getByRole("button", { name: /Delete Project/i }).click();
    await page.getByTestId("confirm-dialog-action").click();

    // Redirected to dashboard, project gone; the client-side push can lag
    // behind the DELETE under parallel dev-server load
    await page.waitForURL("**/dashboard", { timeout: 15000 });
    await expect(page.getByRole("heading", { name })).toHaveCount(0);

    const projects = await (await request.get("/api/projects")).json();
    expect(projects.find((p: { key: string }) => p.key === project.key)).toBeUndefined();
  });

  test("project page no longer carries the delete control", async ({ page }) => {
    await uiLogin(page);
    await page.goto("/project/DEMO");
    await expect(
      page.getByRole("button", { name: /Delete Project/i })
    ).toHaveCount(0);
  });

  test("settings danger zone is hidden from anonymous visitors", async ({
    page,
  }) => {
    await page.goto("/project/DEMO/settings");
    await expect(
      page.getByRole("button", { name: /Delete Project/i })
    ).toHaveCount(0);
  });

  test("should delete a project from the home page card", async ({ page, request }) => {
    await apiLogin(request);
    await uiLogin(page);
    const name = `Card Delete ${Date.now()}`;
    const project = await createTestProject(request, name);

    await page.goto("/dashboard");
    const card = page.locator("div.group", { has: page.getByRole("heading", { name }) });
    await card.getByRole("button", { name: `Delete ${name}` }).click();
    await page.getByTestId("confirm-dialog-action").click();

    // Wait for the dialog to close (it only closes once the DELETE resolves),
    // then for the card to leave the DOM. Role-based queries are unreliable
    // while the open dialog aria-hides the page background.
    await expect(page.getByRole("alertdialog")).toBeHidden();
    await expect(card).toHaveCount(0);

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