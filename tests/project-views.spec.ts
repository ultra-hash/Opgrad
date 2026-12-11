import { test, expect } from "@playwright/test";

test.describe("Project Views", () => {
  test("view toggle offers List, Tree, Release and Sprints", async ({ page }) => {
    await page.goto("/project/DEMO");
    const toggle = page.getByRole("group", { name: "Issue view" });
    await expect(
      toggle.getByRole("link", { name: "List", exact: true })
    ).toBeVisible();
    await expect(
      toggle.getByRole("link", { name: "Tree", exact: true })
    ).toBeVisible();
    await expect(
      toggle.getByRole("link", { name: "Release", exact: true })
    ).toBeVisible();
    await expect(
      toggle.getByRole("link", { name: "Sprints", exact: true })
    ).toBeVisible();
  });

  test("release view groups issues by release", async ({ page }) => {
    await page.goto("/project/DEMO?view=release");

    const groups = page.getByTestId("issue-groups");
    await expect(groups).toBeVisible();

    // Seeded releases show up as sections with their status
    const v10 = page.getByTestId("issue-group-v1.0");
    await expect(v10).toBeVisible();
    await expect(v10).toContainText("Released");
    await expect(
      v10.getByRole("link", { name: "User Authentication" })
    ).toBeVisible();

    const v11 = page.getByTestId("issue-group-v1.1");
    await expect(v11).toBeVisible();
    await expect(v11).toContainText("Upcoming");
    await expect(
      v11.getByRole("link", { name: "Login page flickers on mobile" })
    ).toBeVisible();

    // Untagged issues land in a "No release" section
    const noRelease = page.getByTestId("issue-group-no-release");
    await expect(noRelease).toBeVisible();
  });

  test("sprints view groups issues by sprint", async ({ page }) => {
    await page.goto("/project/DEMO?view=sprints");

    const groups = page.getByTestId("issue-groups");
    await expect(groups).toBeVisible();

    await expect(
      groups.getByRole("heading", { name: "Sprint 1 — Foundation" })
    ).toBeVisible();

    // Issues without a sprint are grouped separately
    await expect(
      groups.getByRole("heading", { name: "Not in a sprint" })
    ).toBeVisible();
  });

  test("toggle round-trips between all views", async ({ page }) => {
    await page.goto("/project/DEMO");
    const toggle = page.getByRole("group", { name: "Issue view" });

    await toggle.getByRole("link", { name: "Release", exact: true }).click();
    await expect(page).toHaveURL(/\?view=release$/);
    await expect(page.getByTestId("issue-groups")).toBeVisible();

    await toggle.getByRole("link", { name: "Sprints", exact: true }).click();
    await expect(page).toHaveURL(/\?view=sprints$/);
    await expect(page.getByTestId("issue-groups")).toBeVisible();

    await toggle.getByRole("link", { name: "List", exact: true }).click();
    await expect(page).toHaveURL(/\/project\/DEMO$/);
    await expect(page.getByTestId("issue-tree")).toHaveCount(0);
  });
});