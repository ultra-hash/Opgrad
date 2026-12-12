import {
  test,
  expect,
  type APIRequestContext,
} from "@playwright/test";
import { apiLogin, uiLogin, revealAll } from "./helpers";

async function createThrowawayIssue(
  request: APIRequestContext,
  title: string
): Promise<{ id: string; displayId: string; status: string }> {
  const projects = await (await request.get("/api/projects")).json();
  const demo = projects.find((p: { key: string }) => p.key === "DEMO");
  expect(demo).toBeDefined();
  const res = await request.post("/api/issues", {
    data: { projectId: demo.id, title, type: "TASK" },
  });
  expect(res.ok()).toBeTruthy();
  return res.json() as Promise<{ id: string; displayId: string; status: string }>;
}

test.describe("Status Updates", () => {
  test("PUT /api/issues requires authentication", async ({ request }) => {
    const res = await request.put("/api/issues/DEMO-1", {
      data: { status: "DONE" },
    });
    expect(res.status()).toBe(401);
  });

  test("PUT status updates the issue and records history", async ({
    request,
  }) => {
    await apiLogin(request);
    const issue = await createThrowawayIssue(
      request,
      `Status API ${Date.now()}`
    );
    try {
      const res = await request.put(`/api/issues/${issue.displayId}`, {
        data: { status: "IN_PROGRESS" },
      });
      expect(res.ok()).toBeTruthy();
      const updated = await res.json();
      expect(updated.status).toBe("IN_PROGRESS");

      const detail = await (
        await request.get(`/api/issues/${issue.displayId}`)
      ).json();
      const statusEntry = detail.history.find(
        (h: { field: string }) => h.field === "status"
      );
      expect(statusEntry).toBeDefined();
      expect(statusEntry.oldValue).toBe(issue.status);
      expect(statusEntry.newValue).toBe("IN_PROGRESS");
      expect(statusEntry.user.name).toBe("Admin User");
    } finally {
      await request.delete(`/api/issues/${issue.displayId}`);
    }
  });

  test("PUT with an unchanged status records no history", async ({
    request,
  }) => {
    await apiLogin(request);
    const issue = await createThrowawayIssue(
      request,
      `Status Noop ${Date.now()}`
    );
    try {
      const res = await request.put(`/api/issues/${issue.displayId}`, {
        data: { status: issue.status },
      });
      expect(res.ok()).toBeTruthy();

      const detail = await (
        await request.get(`/api/issues/${issue.displayId}`)
      ).json();
      expect(detail.history).toHaveLength(0);
    } finally {
      await request.delete(`/api/issues/${issue.displayId}`);
    }
  });

  test("issue page status select updates the issue and shows activity", async ({
    page,
    request,
  }) => {
    await apiLogin(request);
    const issue = await createThrowawayIssue(
      request,
      `Status UI ${Date.now()}`
    );
    try {
      await uiLogin(page);
      await page.goto(`/issue/${issue.displayId}`);

      const trigger = page.getByLabel(`Status for ${issue.displayId}`);
      await trigger.click();
      await page.getByRole("option", { name: "DONE" }).click();
      await expect(trigger).toContainText("DONE");

      // Activity feed (collapsed by default) should show the status change
      await expect(page.getByTestId("activity-toggle")).toContainText("(1)");
      await page.getByTestId("activity-toggle").click();
      await expect(page.getByTestId("activity-entry").first()).toContainText(
        "Status"
      );
    } finally {
      await request.delete(`/api/issues/${issue.displayId}`);
    }
  });

  test("project page inline status select updates a row", async ({
    page,
    request,
  }) => {
    await apiLogin(request);
    const issue = await createThrowawayIssue(
      request,
      `Status Row ${Date.now()}`
    );
    try {
      await uiLogin(page);
      await page.goto("/project/DEMO");
    await revealAll(page);

      const trigger = page.getByLabel(`Status for ${issue.displayId}`);
      await trigger.click();
      await page.getByRole("option", { name: "IN REVIEW" }).click();
      await expect(trigger).toContainText("IN REVIEW");
    } finally {
      await request.delete(`/api/issues/${issue.displayId}`);
    }
  });

  test("anonymous visitors see a badge instead of a select", async ({
    page,
    request,
  }) => {
    await apiLogin(request); // only needed to create the throwaway issue
    const issue = await createThrowawayIssue(
      request,
      `Status Anon ${Date.now()}`
    );
    try {
      await page.goto(`/issue/${issue.displayId}`);
      await expect(
        page.getByLabel(`Status for ${issue.displayId}`)
      ).toHaveCount(0);
    } finally {
      await request.delete(`/api/issues/${issue.displayId}`);
    }
  });
});