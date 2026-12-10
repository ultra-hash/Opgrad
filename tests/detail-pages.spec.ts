import { test, expect } from "@playwright/test";

test.describe("Project Detail Page", () => {
  test("should navigate from home project card to project page", async ({ page }) => {
    await page.goto("/");
    // Click the first project card link
    await page.locator('a[href^="/project/"]:not([href="/project/new"])').first().click();
    await expect(page).toHaveURL(/\/project\/[A-Z]+/);
    // Project heading + issues section should render
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Issues" })).toBeVisible();
    // Sidebar sections
    await expect(page.getByText("Project Lead")).toBeVisible();
    await expect(page.getByText("Members", { exact: false }).first()).toBeVisible();
    await expect(page.getByText("Sprints")).toBeVisible();
  });

  test("should 404 for unknown project key", async ({ page }) => {
    const res = await page.goto("/project/NOSUCHKEY");
    expect(res?.status()).toBe(404);
  });
});

test.describe("Issue Detail Page", () => {
  test("should navigate from home issues table to issue page", async ({ page }) => {
    await page.goto("/");
    // Click the first issue link in the Recent Issues table
    await page.locator('a[href^="/issue/"]').first().click();
    await expect(page).toHaveURL(/\/issue\/[A-Z]+-\d+/);
    // Issue details sidebar should render
    await expect(page.getByRole("heading", { name: "Details" })).toBeVisible();
    await expect(page.getByText("Priority")).toBeVisible();
    await expect(page.getByText("Reporter")).toBeVisible();
    // Breadcrumb back to project
    await expect(page.locator('a[href^="/project/"]').first()).toBeVisible();
  });

  test("issue page links back to its project via breadcrumb", async ({ page }) => {
    // Grab a real issue displayId from the API
    const res = await page.request.get("/api/issues?limit=1");
    const issues = await res.json();
    const displayId = issues[0].displayId as string;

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