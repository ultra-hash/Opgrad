import { test, expect, type APIRequestContext } from "@playwright/test";
import { Client } from "pg";
import "dotenv/config";
import { apiLogin, uiLogin, revealAll } from "./helpers";

async function getDemo(request: APIRequestContext) {
  const projects = await (await request.get("/api/projects")).json();
  const demo = projects.find((p: { key: string }) => p.key === "DEMO");
  expect(demo).toBeDefined();
  return demo as { id: string };
}

async function createThrowawayIssue(
  request: APIRequestContext,
  title: string
): Promise<{ id: string; displayId: string }> {
  const demo = await getDemo(request);
  const res = await request.post("/api/issues", {
    data: { projectId: demo.id, title, type: "TASK" },
  });
  expect(res.ok()).toBeTruthy();
  return res.json() as Promise<{ id: string; displayId: string }>;
}

async function seededListRelease(
  request: APIRequestContext,
  name: string
): Promise<string> {
  const res = await request.get("/api/releases?projectId=");
  const releases = (await res.json()) as { id: string; name: string }[];
  const release = releases.find((r) => r.name === name);
  expect(release, `seeded release ${name}`).toBeTruthy();
  return release!.id;
}

test.describe("Inline Assignee Updates", () => {
  test("list view inline select updates the assignee and records history", async ({
    page,
    request,
  }) => {
    await apiLogin(request);
    const issue = await createThrowawayIssue(
      request,
      `List Assignee ${Date.now()}`
    );
    try {
      await uiLogin(page);
      await page.goto("/project/DEMO");
      await revealAll(page);

      const trigger = page.getByLabel(`Assignee for ${issue.displayId}`);
      await expect(trigger).toBeVisible();
      await trigger.click();
      // Only project members are offered
      await expect(
        page.getByRole("option", { name: "Unassigned" })
      ).toHaveCount(1);
      await page.getByRole("option", { name: "Dev User" }).click();
      await expect(trigger).toContainText("Dev User");

      // The API reflects the change and history was recorded
      const detail = await (
        await request.get(`/api/issues/${issue.displayId}`)
      ).json();
      expect(detail.assignee.name).toBe("Dev User");
      const entry = detail.history.find(
        (h: { field: string }) => h.field === "assignee"
      );
      expect(entry.oldValue).toBe("Unassigned");
      expect(entry.newValue).toBe("Dev User");
    } finally {
      await request.delete(`/api/issues/${issue.displayId}`);
    }
  });

  test("release view inline select updates the assignee", async ({
    page,
    request,
  }) => {
    await apiLogin(request);
    const issue = await createThrowawayIssue(
      request,
      `Release Assignee ${Date.now()}`
    );
    const v11Id = await seededListRelease(request, "v1.1");
    try {
      // Tag the throwaway issue with the planned v1.1 release
      const tag = await request.put(`/api/issues/${issue.displayId}`, {
        data: { releaseId: v11Id },
      });
      expect(tag.ok()).toBeTruthy();

      await uiLogin(page);
      await page.goto("/project/DEMO?view=releases");
      await page.getByTestId("release-toggle-v1.1").click();

      const body = page.getByTestId("release-body-v1.1");
      const trigger = body.getByLabel(`Assignee for ${issue.displayId}`);
      await expect(trigger).toBeVisible();
      await trigger.click();
      await page.getByRole("option", { name: "Dev User" }).click();
      await expect(trigger).toContainText("Dev User");

      const detail = await (
        await request.get(`/api/issues/${issue.displayId}`)
      ).json();
      expect(detail.assignee.name).toBe("Dev User");
    } finally {
      await request.delete(`/api/issues/${issue.displayId}`);
    }
  });

  test("release detail page inline select updates the assignee", async ({
    page,
    request,
  }) => {
    await apiLogin(request);
    const issue = await createThrowawayIssue(
      request,
      `Release Detail Assignee ${Date.now()}`
    );
    const v11Id = await seededListRelease(request, "v1.1");
    try {
      const tag = await request.put(`/api/issues/${issue.displayId}`, {
        data: { releaseId: v11Id },
      });
      expect(tag.ok()).toBeTruthy();

      await uiLogin(page);
      await page.goto(`/project/DEMO/releases/${v11Id}`);

      const trigger = page.getByLabel(`Assignee for ${issue.displayId}`);
      await expect(trigger).toBeVisible();
      await trigger.click();
      await page.getByRole("option", { name: "Dev User" }).click();
      await expect(trigger).toContainText("Dev User");

      const detail = await (
        await request.get(`/api/issues/${issue.displayId}`)
      ).json();
      expect(detail.assignee.name).toBe("Dev User");
    } finally {
      await request.delete(`/api/issues/${issue.displayId}`);
    }
  });

  test("sprint view inline select updates the assignee", async ({
    page,
    request,
  }) => {
    await apiLogin(request);
    // DEMO-5 is linked to the seeded sprint by the seed script
    const before = await (await request.get("/api/issues/DEMO-5")).json();
    const originalAssigneeId: string | null = before.assignee?.id ?? null;
    try {
      await uiLogin(page);
      await page.goto("/project/DEMO?view=sprints");
      await page.getByTestId("sprint-toggle-Sprint 1 — Foundation").click();

      const body = page.getByTestId("sprint-body-Sprint 1 — Foundation");
      const trigger = body.getByLabel("Assignee for DEMO-5");
      await expect(trigger).toBeVisible();
      await trigger.click();
      await page.getByRole("option", { name: "Dev User" }).click();
      await expect(trigger).toContainText("Dev User");

      const detail = await (await request.get("/api/issues/DEMO-5")).json();
      expect(detail.assignee.name).toBe("Dev User");
    } finally {
      // Restore the seeded assignee so other specs see stable data
      const client = new Client({ connectionString: process.env.DATABASE_URL });
      await client.connect();
      try {
        await client.query(
          'UPDATE "Issue" SET "assigneeId" = $1 WHERE "displayId" = $2',
          [originalAssigneeId, "DEMO-5"]
        );
      } finally {
        await client.end();
      }
    }
  });

  test("anonymous visitors see a chip instead of a select", async ({
    page,
  }) => {
    await page.goto("/project/DEMO");
    // DEMO is public, so the list renders — but read-only
    await expect(page.getByTestId("issue-tree")).toBeVisible();
    await expect(page.getByLabel("Assignee for DEMO-1")).toHaveCount(0);
    // The seeded assignee shows as a chip
    await expect(page.getByTestId("tree-row-DEMO-1")).toContainText(
      "Dev User"
    );
  });
});