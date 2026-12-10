import { test, expect, type APIRequestContext } from "@playwright/test";
import { apiLogin, uiLogin } from "./helpers";

async function createThrowawayIssue(
  request: APIRequestContext,
  title: string
): Promise<{ id: string; displayId: string }> {
  const projects = await (await request.get("/api/projects")).json();
  const demo = projects.find((p: { key: string }) => p.key === "DEMO");
  const res = await request.post("/api/issues", {
    data: { projectId: demo.id, title },
  });
  expect(res.ok()).toBeTruthy();
  return res.json();
}

test.describe("Release Field", () => {
  test("PUT sets the release and records history", async ({ request }) => {
    await apiLogin(request);
    const issue = await createThrowawayIssue(
      request,
      `Release API ${Date.now()}`
    );
    try {
      const res = await request.put(`/api/issues/${issue.displayId}`, {
        data: { release: "v2.0" },
      });
      expect(res.ok()).toBeTruthy();
      expect((await res.json()).release).toBe("v2.0");

      const detail = await (
        await request.get(`/api/issues/${issue.displayId}`)
      ).json();
      const entry = detail.history.find(
        (h: { field: string }) => h.field === "release"
      );
      expect(entry).toBeDefined();
      expect(entry.oldValue).toBeNull();
      expect(entry.newValue).toBe("v2.0");

      // Clearing it records the reverse transition
      const clear = await request.put(`/api/issues/${issue.displayId}`, {
        data: { release: null },
      });
      expect((await clear.json()).release).toBeNull();
      const after = await (
        await request.get(`/api/issues/${issue.displayId}`)
      ).json();
      const clearEntry = after.history.find(
        (h: { field: string }) => h.field === "release"
      );
      expect(clearEntry.oldValue).toBe("v2.0");
      expect(clearEntry.newValue).toBeNull();
    } finally {
      await request.delete(`/api/issues/${issue.displayId}`);
    }
  });

  test("release update requires authentication", async ({ request }) => {
    await apiLogin(request);
    const issue = await createThrowawayIssue(
      request,
      `Release Auth ${Date.now()}`
    );
    try {
      // Bare fetch has no session cookie
      const res = await fetch(
        `http://localhost:3000/api/issues/${issue.displayId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ release: "v9.9" }),
        }
      );
      expect(res.status).toBe(401);
    } finally {
      await request.delete(`/api/issues/${issue.displayId}`);
    }
  });

  test("issue page release input edits and persists the value", async ({
    page,
    request,
  }) => {
    await apiLogin(request);
    await uiLogin(page);

    await page.goto("/issue/DEMO-1");
    const input = page.getByLabel("Release for DEMO-1");
    await expect(input).toBeVisible();
    await input.fill("v2.0");
    await input.press("Enter");

    // The change shows up in the activity feed (newest first)
    await expect(
      page
        .getByTestId("activity-entry")
        .filter({ hasText: "v2.0" })
        .first()
    ).toBeVisible();

    // Value persists across a reload
    await page.reload();
    await expect(page.getByLabel("Release for DEMO-1")).toHaveValue("v2.0");

    // Clean up back to empty
    await page.getByLabel("Release for DEMO-1").fill("");
    await page.getByLabel("Release for DEMO-1").press("Enter");
  });

  test("seeded release is displayed on the issue page", async ({ page }) => {
    await page.goto("/issue/DEMO-2");
    // Anonymous visitors see plain text, not an input
    await expect(page.getByLabel("Release for DEMO-2")).toHaveCount(0);
    await expect(page.getByText("v1.0")).toBeVisible();
  });

  test("new issue form accepts a release", async ({ page, request }) => {
    await apiLogin(request);
    const title = `Release Form ${Date.now()}`;
    let displayId: string | null = null;
    try {
      await uiLogin(page);
      await page.goto("/project/DEMO/new-issue");
      await page.getByLabel(/Title/i).fill(title);
      await page.getByLabel("Release").fill("v3.0");
      await page.getByRole("button", { name: "Create Issue" }).click();
      await expect(page).toHaveURL(/\/issue\/DEMO-\d+/);

      const issues = await (await request.get("/api/issues")).json();
      const mine = issues.find((i: { title: string }) => i.title === title);
      expect(mine.release).toBe("v3.0");
      displayId = mine.displayId;
    } finally {
      if (displayId) {
        await request.delete(`/api/issues/${displayId}`);
      }
    }
  });
});