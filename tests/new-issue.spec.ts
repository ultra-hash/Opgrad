import { test, expect } from "@playwright/test";
import { uiLogin } from "./helpers";

test.describe("New Issue Page", () => {
  test.beforeEach(async ({ page }) => {
    await uiLogin(page);
    await page.goto("/project/DEMO/new-issue");
  });

  test("should render the create issue form", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: /Create New Issue/i })
    ).toBeVisible();
    await expect(page.getByLabel(/Title/i)).toBeVisible();
    await expect(page.getByLabel(/Type/i)).toBeVisible();
    await expect(page.getByLabel(/Priority/i)).toBeVisible();
    await expect(page.getByLabel(/Status/i)).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Create Issue/i })
    ).toBeVisible();
  });

  test("should 404 for an unknown project key", async ({ page }) => {
    const res = await page.goto("/project/NOPE99/new-issue");
    expect(res?.status()).toBe(404);
  });

  test("project page New Issue link navigates here", async ({ page }) => {
    await page.goto("/project/DEMO");
    await page.getByRole("link", { name: /New Issue/i }).click();
    await expect(page).toHaveURL("/project/DEMO/new-issue");
  });

  test("should show validation error for empty title", async ({ page }) => {
    await page.getByLabel(/Title/i).fill("");
    await page.getByRole("button", { name: /Create Issue/i }).click();
    await expect(page.getByText(/Title is required/i)).toBeVisible();
  });

  test("should create an issue and navigate to its detail page", async ({ page }) => {
    const title = `E2E Issue ${Date.now()}`;
    await page.getByLabel(/Title/i).fill(title);
    await page.locator("#type").click();
    await page.getByRole("option", { name: "Bug" }).click();
    await page.locator("#priority").click();
    await page.getByRole("option", { name: "HIGH" }).click();
    await page
      .getByLabel(/Labels/i)
      .fill("e2e, automated");
    await page.getByRole("button", { name: /Create Issue/i }).click();

    // Should land on the new issue's detail page
    await expect(page).toHaveURL(/\/issue\/DEMO-\d+/);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page.getByText("HIGH")).toBeVisible();
    await expect(page.getByText("Bug", { exact: true }).first()).toBeVisible();

    // Cleanup
    const res = await page.request.get("/api/issues");
    expect(res.ok()).toBeTruthy();
    const all = await res.json();
    const created = all.find((i: { title: string }) => i.title === title);
    if (created) {
      await page.request.delete(`/api/issues/${created.displayId}`);
    }
  });
});