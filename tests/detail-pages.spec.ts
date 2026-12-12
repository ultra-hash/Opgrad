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
  test("should navigate from home issues table to issue page", async ({ page, request }) => {
    await uiLogin(page);
    // The dashboard's recent-issues table shows only the 10 most recently
    // updated issues and concurrent specs constantly touch issues, so pin
    // DEMO-1 to the top with a no-op update before reading the dashboard.
    await apiLogin(request);
    const current = await (await request.get("/api/issues/DEMO-1")).json();
    await request.put(`/api/issues/DEMO-1`, { data: { title: current.title } });

    await page.goto("/dashboard");
    // Click a link to the seeded DEMO-1 issue (stable data — ephemeral test
    // issues created/deleted by other specs also match /issue/DEMO-*)
    await page.locator('a[href="/issue/DEMO-1"]').first().click();
    await expect(page).toHaveURL("/issue/DEMO-1");
    // Issue details sidebar should render
    await expect(page.getByRole("heading", { name: "Details" })).toBeVisible();
    await expect(page.getByText("Priority")).toBeVisible();
    await expect(page.getByText("Reporter")).toBeVisible();
    // Breadcrumb back to project
    await expect(page.locator('a[href^="/project/"]').first()).toBeVisible();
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