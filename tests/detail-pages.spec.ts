import { test, expect } from "@playwright/test";
import { apiLogin, uiLogin } from "./helpers";

test.describe("Project Detail Page", () => {
  test("should navigate from home project card to project page", async ({ page }) => {
    await uiLogin(page);
    await page.goto("/dashboard");
    // Click the seeded demo project card (stable data, unlike freshly created projects)
    await page.getByRole("link", { name: "Opgrad Demo" }).click();
    await expect(page).toHaveURL("/project/DEMO");
    // Project heading + issues section should render
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Issues" })).toBeVisible();
    // Sidebar sections
    await expect(page.getByText("Project Lead")).toBeVisible();
    await expect(page.getByText("Members", { exact: false }).first()).toBeVisible();
  });

  test("should 404 for unknown project key", async ({ page }) => {
    const res = await page.goto("/project/NOSUCHKEY");
    expect(res?.status()).toBe(404);
  });
});

test.describe("Issue Detail Page", () => {
  test("should navigate from dashboard my-work list to issue page", async ({
    page,
    request,
  }) => {
    // Sign in as the seeded dev user so the throwaway issue shows up under
    // "My open work" on the dashboard (the recent-issues table is gone)
    const DEV_EMAIL = "dev@opgrad.dev";
    await apiLogin(request, DEV_EMAIL);
    const { user: me } = await (await request.get("/api/auth/me")).json();

    // Create a throwaway issue assigned to the signed-in user
    const projects = await (await request.get("/api/projects")).json();
    const demo = projects.find((p: { key: string }) => p.key === "DEMO");
    expect(demo).toBeDefined();
    const title = `My Work ${Date.now()}`;
    const created = await (
      await request.post("/api/issues", {
        data: {
          projectId: demo.id,
          title,
          type: "TASK",
          assigneeId: me.id,
        },
      })
    ).json();
    expect(created.displayId).toBeTruthy();

    try {
      await uiLogin(page, DEV_EMAIL);
      await page.goto("/dashboard");
      await page
        .locator(`a[href="/issue/${created.displayId}"]`)
        .first()
        .click();
      await expect(page).toHaveURL(`/issue/${created.displayId}`);
      // Issue details sidebar should render
      await expect(
        page.getByRole("heading", { name: "Details" })
      ).toBeVisible();
      await expect(page.getByText("Priority")).toBeVisible();
      await expect(page.getByText("Reporter")).toBeVisible();
      // Breadcrumb back to project
      await expect(
        page.locator('a[href^="/project/"]').first()
      ).toBeVisible();
    } finally {
      await request.delete(`/api/issues/${created.displayId}`);
    }
  });

  test("issue page links back to its project via breadcrumb", async ({ page }) => {
    // Use the seeded DEMO-1 issue (stable data — ephemeral test issues are
    // created/deleted concurrently by other specs)
    const displayId = "DEMO-1";

    await page.goto(`/issue/${displayId}`);
    // Breadcrumb project link should navigate to the project page
    await page
      .locator('a[href^="/project/"]')
      .filter({ hasText: /\S/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/project\/[A-Z]+/);
  });

  test("should 404 for unknown issue display id", async ({ page }) => {
    const res = await page.goto("/issue/NOSUCH-9999");
    expect(res?.status()).toBe(404);
  });
});