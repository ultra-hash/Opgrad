import {
  test,
  expect,
  type APIRequestContext,
} from "@playwright/test";
import { apiLogin, uiLogin } from "./helpers";

async function createThrowawayIssue(
  request: APIRequestContext,
  title: string
): Promise<{ id: string; displayId: string }> {
  const projects = await (await request.get("/api/projects")).json();
  const demo = projects.find((p: { key: string }) => p.key === "DEMO");
  expect(demo).toBeDefined();
  const res = await request.post("/api/issues", {
    data: { projectId: demo.id, title, type: "TASK" },
  });
  expect(res.ok()).toBeTruthy();
  return res.json() as Promise<{ id: string; displayId: string }>;
}

/** A valid user id, taken from a seeded comment author. */
async function getSeededUserId(request: APIRequestContext): Promise<string> {
  const issues = await (await request.get("/api/issues")).json();
  const demo1 = issues.find((i: { displayId: string }) => i.displayId === "DEMO-1");
  const comments = await (
    await request.get(`/api/comments?issueId=${demo1.id}`)
  ).json();
  const userId = comments[0]?.user?.id as string | undefined;
  expect(userId, "seeded comment should provide a user id").toBeTruthy();
  return userId!;
}

test.describe("Assignee Updates", () => {
  test("PUT assigneeId requires authentication", async ({ request }) => {
    const userId = await getSeededUserId(request);
    const res = await request.put("/api/issues/DEMO-1", {
      data: { assigneeId: userId },
    });
    expect(res.status()).toBe(401);
  });

  test("PUT assigneeId updates the assignee and records history", async ({
    request,
  }) => {
    await apiLogin(request);
    const userId = await getSeededUserId(request);
    const issue = await createThrowawayIssue(
      request,
      `Assignee API ${Date.now()}`
    );
    try {
      const res = await request.put(`/api/issues/${issue.displayId}`, {
        data: { assigneeId: userId },
      });
      expect(res.ok()).toBeTruthy();
      const updated = await res.json();
      expect(updated.assigneeId).toBe(userId);

      const detail = await (
        await request.get(`/api/issues/${issue.displayId}`)
      ).json();
      const assigneeEntry = detail.history.find(
        (h: { field: string }) => h.field === "assignee"
      );
      expect(assigneeEntry).toBeDefined();
      expect(assigneeEntry.oldValue).toBe("Unassigned");
      expect(assigneeEntry.newValue).not.toBe("Unassigned");

      // Unassign again
      const unassign = await request.put(`/api/issues/${issue.displayId}`, {
        data: { assigneeId: null },
      });
      expect((await unassign.json()).assigneeId).toBeNull();
    } finally {
      await request.delete(`/api/issues/${issue.displayId}`);
    }
  });

  test("issue page assignee select updates the issue and shows activity", async ({
    page,
    request,
  }) => {
    await apiLogin(request);
    const issue = await createThrowawayIssue(
      request,
      `Assignee UI ${Date.now()}`
    );
    try {
      await uiLogin(page);
      await page.goto(`/issue/${issue.displayId}`);

      const select = page.getByLabel(`Assignee for ${issue.displayId}`);
      await select.selectOption({ label: "Dev User" });
      await expect(select).not.toHaveValue("");

      await expect(page.getByTestId("activity-entry").first()).toContainText(
        "Assignee"
      );
    } finally {
      await request.delete(`/api/issues/${issue.displayId}`);
    }
  });

  test("project page inline assignee select updates a row", async ({
    page,
    request,
  }) => {
    await apiLogin(request);
    const issue = await createThrowawayIssue(
      request,
      `Assignee Row ${Date.now()}`
    );
    try {
      await uiLogin(page);
      await page.goto("/project/DEMO");

      const row = page.locator("tr", {
        has: page.getByText(issue.displayId, { exact: true }),
      });
      const select = row.getByLabel(`Assignee for ${issue.displayId}`);
      await select.selectOption({ label: "Designer User" });
      await expect(select).not.toHaveValue("");
    } finally {
      await request.delete(`/api/issues/${issue.displayId}`);
    }
  });

  test("anonymous visitors see text instead of a select", async ({
    page,
    request,
  }) => {
    await apiLogin(request); // only needed to create the throwaway issue
    const issue = await createThrowawayIssue(
      request,
      `Assignee Anon ${Date.now()}`
    );
    try {
      await page.goto(`/issue/${issue.displayId}`);
      await expect(
        page.getByLabel(`Assignee for ${issue.displayId}`)
      ).toHaveCount(0);
      await expect(page.getByText("Unassigned")).toBeVisible();
    } finally {
      await request.delete(`/api/issues/${issue.displayId}`);
    }
  });
});