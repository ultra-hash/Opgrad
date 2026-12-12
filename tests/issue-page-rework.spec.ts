import {
  test,
  expect,
  type APIRequestContext,
} from "@playwright/test";
import { apiLogin, uiLogin } from "./helpers";

async function createThrowawayIssue(
  request: APIRequestContext,
  title: string,
  extra: Record<string, unknown> = {}
): Promise<{ id: string; displayId: string }> {
  const projects = await (await request.get("/api/projects")).json();
  const demo = projects.find((p: { key: string }) => p.key === "DEMO");
  expect(demo).toBeDefined();
  const res = await request.post("/api/issues", {
    data: { projectId: demo.id, title, type: "TASK", ...extra },
  });
  expect(res.ok()).toBeTruthy();
  return res.json() as Promise<{ id: string; displayId: string }>;
}

test.describe("Issue Detail Page Rework", () => {
  test("priority can be updated inline from the issue page", async ({
    page,
    request,
  }) => {
    await apiLogin(request);
    const issue = await createThrowawayIssue(
      request,
      `Priority UI ${Date.now()}`
    );
    try {
      await uiLogin(page);
      await page.goto(`/issue/${issue.displayId}`);

      const trigger = page.getByLabel(`Priority for ${issue.displayId}`);
      await trigger.click();
      await page.getByRole("option", { name: "HIGH", exact: true }).click();

      // The change is recorded in the activity trail
      await page.getByTestId("activity-toggle").click();
      await expect(page.getByTestId("activity-entry").first()).toContainText(
        "Priority"
      );

      // And persists after reload
      await page.reload();
      await expect(trigger).toContainText("HIGH");
    } finally {
      await request.delete(`/api/issues/${issue.displayId}`);
    }
  });

  test("anonymous visitors see priority as text, not a select", async ({
    page,
    request,
  }) => {
    await apiLogin(request); // only needed to create the throwaway issue
    const issue = await createThrowawayIssue(
      request,
      `Priority Anon ${Date.now()}`
    );
    try {
      await page.goto(`/issue/${issue.displayId}`);
      await expect(
        page.getByLabel(`Priority for ${issue.displayId}`)
      ).toHaveCount(0);
      // Default priority is MEDIUM, shown as plain text
      await expect(page.getByText("MEDIUM", { exact: true })).toBeVisible();
    } finally {
      await request.delete(`/api/issues/${issue.displayId}`);
    }
  });

  test("sub-task progress summarizes the whole subtree", async ({
    page,
    request,
  }) => {
    await apiLogin(request);
    // Build a self-contained epic → 2 children (one done) so the assertion
    // does not depend on the seeded demo data.
    const stamp = Date.now();
    const epic = await createThrowawayIssue(request, `Rework Epic ${stamp}`);
    const childA = await createThrowawayIssue(request, `Rework Child A ${stamp}`, {
      parentIssueId: epic.id,
    });
    await createThrowawayIssue(request, `Rework Child B ${stamp}`, {
      parentIssueId: epic.id,
    });
    try {
      // Complete one of the two children
      const done = await request.put(`/api/issues/${childA.displayId}`, {
        data: { status: "DONE" },
      });
      expect(done.ok()).toBeTruthy();

      await page.goto(`/issue/${epic.displayId}`);
      await expect(page.getByTestId("subtasks-section")).toBeVisible();
      await expect(page.getByTestId("subtask-progress")).toHaveText(
        "1 of 2 done"
      );
    } finally {
      // Deleting the epic cascades its sub-tasks
      await request.delete(`/api/issues/${epic.displayId}`);
    }
  });

  test("sprint chip links to the project's sprint view", async ({ page }) => {
    // DEMO-3 is linked to the seeded active sprint
    await page.goto("/issue/DEMO-3");
    const chip = page.getByRole("link", { name: "Sprint 1 — Foundation" });
    await expect(chip).toBeVisible();
    await expect(chip).toHaveAttribute("href", "/project/DEMO?view=sprints");
  });

  test("issues past their due date are flagged as overdue", async ({
    page,
    request,
  }) => {
    await apiLogin(request);
    const issue = await createThrowawayIssue(request, `Overdue ${Date.now()}`, {
      dueDate: new Date(Date.now() - 86_400_000).toISOString(),
    });
    try {
      await page.goto(`/issue/${issue.displayId}`);
      await expect(page.getByText(/Overdue —/)).toBeVisible();
    } finally {
      await request.delete(`/api/issues/${issue.displayId}`);
    }
  });
});