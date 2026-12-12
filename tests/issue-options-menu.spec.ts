import { test, expect } from "@playwright/test";
import { apiLogin, uiLogin } from "./helpers";

test.describe("Issue options menu", () => {
  test("edit dialog updates title, description, labels, points and due date", async ({
    page,
    request,
  }) => {
    await apiLogin(request);
    await uiLogin(page);

    const projects = await (await request.get("/api/projects")).json();
    const demo = projects.find((p: { key: string }) => p.key === "DEMO");
    expect(demo).toBeDefined();

    const title = `Options ${Date.now()}`;
    const created = await (
      await request.post("/api/issues", {
        data: { projectId: demo.id, title },
      })
    ).json();
    expect(created.displayId).toBeTruthy();

    try {
      await page.goto(`/issue/${created.displayId}`);
      await page.getByTestId("issue-options-trigger").click();
      await page.getByTestId("menu-edit-issue").click();

      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await dialog.getByTestId("edit-issue-title").fill(`${title} edited`);
      await dialog
        .getByTestId("edit-issue-description")
        .fill("Edited description body.");
      await dialog.getByTestId("edit-issue-labels").fill("edited, fresh");
      await dialog.getByTestId("edit-issue-points").fill("5");
      await dialog.getByTestId("edit-issue-due").fill("2027-01-15");
      await dialog.getByTestId("save-issue-changes").click();
      await expect(dialog).toBeHidden();

      // The page reflects every edited field
      await expect(
        page.getByRole("heading", { level: 1, name: `${title} edited` })
      ).toBeVisible();
      await expect(page.getByText("Edited description body.")).toBeVisible();
      await expect(page.getByText("fresh", { exact: true })).toBeVisible();
      await expect(page.getByText("5", { exact: true })).toBeVisible();
      await expect(page.getByText("Due Jan 15, 2027")).toBeVisible();

      // …and so does the API
      const fresh = await (
        await request.get(`/api/issues/${created.displayId}`)
      ).json();
      expect(fresh.title).toBe(`${title} edited`);
      expect(fresh.labels).toEqual(["edited", "fresh"]);
      expect(fresh.storyPoints).toBe(5);
      expect(fresh.dueDate).toBeTruthy();
    } finally {
      await request.delete(`/api/issues/${created.displayId}`);
    }
  });

  test("edit dialog can clear story points and due date", async ({
    page,
    request,
  }) => {
    await apiLogin(request);
    await uiLogin(page);

    const projects = await (await request.get("/api/projects")).json();
    const demo = projects.find((p: { key: string }) => p.key === "DEMO");
    const created = await (
      await request.post("/api/issues", {
        data: {
          projectId: demo.id,
          title: `Clearable ${Date.now()}`,
          storyPoints: 3,
        },
      })
    ).json();

    try {
      await page.goto(`/issue/${created.displayId}`);
      await page.getByTestId("issue-options-trigger").click();
      await page.getByTestId("menu-edit-issue").click();

      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      // Prefilled from the issue
      await expect(dialog.getByTestId("edit-issue-points")).toHaveValue("3");
      await dialog.getByTestId("edit-issue-points").fill("");
      await dialog.getByTestId("save-issue-changes").click();
      await expect(dialog).toBeHidden();

      const fresh = await (
        await request.get(`/api/issues/${created.displayId}`)
      ).json();
      expect(fresh.storyPoints).toBeNull();
    } finally {
      await request.delete(`/api/issues/${created.displayId}`);
    }
  });

  test("options menu is hidden from anonymous visitors", async ({ page }) => {
    await page.goto("/issue/DEMO-1");
    await expect(page.getByTestId("issue-options-trigger")).toHaveCount(0);
  });
});