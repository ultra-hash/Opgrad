import { test, expect } from "@playwright/test";
import { uiLogin } from "./helpers";

test.describe("New Project Page", () => {
  test.beforeEach(async ({ page }) => {
    await uiLogin(page);
    await page.goto("/project/new");
  });

  test("should render the create project form", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: /Create New Project/i })
    ).toBeVisible();
    await expect(page.getByLabel(/Project Name/i)).toBeVisible();
    await expect(page.getByLabel(/Project Key/i)).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Create Project/i })
    ).toBeVisible();
  });

  test("should show validation errors for invalid input", async ({ page }) => {
    await page.getByLabel(/Project Name/i).fill("");
    await page.getByLabel(/Project Key/i).fill("A");
    await page.getByRole("button", { name: /Create Project/i }).click();
    await expect(page.getByText(/Project name is required/i)).toBeVisible();
    await expect(
      page.getByText(/Key must be at least 2 characters/i)
    ).toBeVisible();
  });

  test("home page New Project link navigates here", async ({ page }) => {
    await page.goto("/dashboard");
    await page.getByRole("link", { name: /New Project/i }).click();
    await expect(page).toHaveURL("/project/new");
    await expect(
      page.getByRole("heading", { name: /Create New Project/i })
    ).toBeVisible();
  });

  test("should create a project and return home", async ({ page }) => {
    const key = `T${Date.now() % 100000}`.slice(0, 6); // unique-ish key
    await page.getByLabel(/Project Name/i).fill(`E2E Test ${key}`);
    await page.getByLabel(/Project Key/i).fill(key);
    await page
      .getByLabel(/Description/i)
      .fill("Created by Playwright e2e test");
    // Icon is chosen from the picker, not free text
    await expect(page.getByTestId("icon-picker")).toBeVisible();
    await page.getByTestId("icon-option-rocket").click();
    await page.getByRole("button", { name: /Create Project/i }).click();

    // The client-side navigation to the dashboard can lag behind the API
    // write under parallel dev-server load; give it generous time.
    await page.waitForURL("**/dashboard", { timeout: 15000 });
    await expect(
      page.getByRole("heading", { name: `E2E Test ${key}` })
    ).toBeVisible({ timeout: 15000 });
    // The picked icon renders on the dashboard card
    await expect(
      page
        .locator('[data-testid="project-icon"][data-icon="rocket"]')
        .first()
    ).toBeVisible();

    // Cleanup
    const res = await page.request.get("/api/projects");
    const projects = await res.json();
    const created = projects.find((p: { key: string }) => p.key === key);
    if (created) {
      await page.request.delete(`/api/projects/${created.id}`);
    }
  });
});