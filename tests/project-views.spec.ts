import { test, expect } from "@playwright/test";

test.describe("Project Views", () => {
  test("view toggle offers List, Releases and Sprints", async ({ page }) => {
    await page.goto("/project/DEMO");
    const toggle = page.getByRole("group", { name: "Issue view" });
    await expect(
      toggle.getByRole("link", { name: "List", exact: true })
    ).toBeVisible();
    await expect(
      toggle.getByRole("link", { name: "Releases", exact: true })
    ).toBeVisible();
    await expect(
      toggle.getByRole("link", { name: "Sprints", exact: true })
    ).toBeVisible();
  });

  test("releases view lists releases under the Releases tab", async ({ page }) => {
    await page.goto("/project/DEMO?view=releases");

    const panel = page.getByTestId("releases-panel");
    await expect(panel).toBeVisible();

    // Seeded v1.0 shows up as a row; clicking expands its tasks inline
    await page.getByTestId("release-toggle-v1.0").click();
    await expect(
      page
        .getByTestId("release-v1.0")
        .getByRole("link", { name: "User Authentication" })
    ).toBeVisible();
  });

  test("sprints view lists sprints and expands their tasks inline", async ({ page }) => {
    await page.goto("/project/DEMO?view=sprints");

    const panel = page.getByTestId("sprints-panel");
    await expect(panel).toBeVisible();

    // Seeded sprint shows up as a row with its status
    const sprint = page.getByTestId("sprint-Sprint 1 — Foundation");
    await expect(sprint).toBeVisible();
    await expect(sprint.getByTestId("sprint-status-Sprint 1 — Foundation")).toBeVisible();

    // Clicking the row expands its task list inline
    await page.getByTestId("sprint-toggle-Sprint 1 — Foundation").click();
    await expect(
      page.getByTestId("sprint-body-Sprint 1 — Foundation")
    ).toBeVisible();

    // Collapsing again hides it
    await page.getByTestId("sprint-toggle-Sprint 1 — Foundation").click();
    await expect(
      page.getByTestId("sprint-body-Sprint 1 — Foundation")
    ).toHaveCount(0);
  });

  test("toggle round-trips between all views", async ({ page }) => {
    await page.goto("/project/DEMO");
    const toggle = page.getByRole("group", { name: "Issue view" });

    await toggle.getByRole("link", { name: "Releases", exact: true }).click();
    await expect(page).toHaveURL(/\?view=releases$/);
    await expect(page.getByTestId("releases-panel")).toBeVisible();

    await toggle.getByRole("link", { name: "Sprints", exact: true }).click();
    await expect(page).toHaveURL(/\?view=sprints$/);
    await expect(page.getByTestId("sprints-panel")).toBeVisible();

    await toggle.getByRole("link", { name: "List", exact: true }).click();
    await expect(page).toHaveURL(/\/project\/DEMO$/);
    await expect(page.getByTestId("issue-tree")).toBeVisible();
  });
});