import {
  test,
  expect,
  type APIRequestContext,
} from "@playwright/test";
import { Client } from "pg";
import "dotenv/config";
import { apiLogin, uiLogin } from "./helpers";

async function deleteUserByEmail(email: string) {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query('DELETE FROM "User" WHERE email = $1', [email]);
  } finally {
    await client.end();
  }
}

/** Register via raw fetch so the test context's session cookies stay intact. */
async function registerExtraUser(name: string, email: string) {
  const res = await fetch("http://localhost:3000/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password: "password123" }),
  });
  expect(res.ok, "register should succeed").toBeTruthy();
  return res.json() as Promise<{ id: string }>;
}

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

      const trigger = page.getByLabel(`Assignee for ${issue.displayId}`);
      await trigger.click();
      await page.getByRole("option", { name: "Dev User" }).click();
      await expect(trigger).toContainText("Dev User");

      // Activity card is collapsed by default — expand it first
      await page.getByTestId("activity-toggle").click();
      await expect(page.getByTestId("activity-entry").first()).toContainText(
        "Assignee"
      );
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

  test("POST respects an explicit reporterId", async ({ request }) => {
    await apiLogin(request);
    const email = `reporter-${Date.now()}@test.dev`;
    const extra = await registerExtraUser("Reporter Person", email);
    const issue = await createThrowawayIssue(
      request,
      `Reporter API ${Date.now()}`
    );
    try {
      const projects = await (await request.get("/api/projects")).json();
      const demo = projects.find((p: { key: string }) => p.key === "DEMO");
      const res = await request.post("/api/issues", {
        data: {
          projectId: demo.id,
          title: `Reporter Explicit ${Date.now()}`,
          reporterId: extra.id,
        },
      });
      expect(res.ok()).toBeTruthy();
      const created = await res.json();
      expect(created.reporterId).toBe(extra.id);
      await request.delete(`/api/issues/${created.displayId}`);
    } finally {
      await request.delete(`/api/issues/${issue.displayId}`);
      await deleteUserByEmail(email);
    }
  });

  test("POST rejects an assignee who is not a project member", async ({
    request,
  }) => {
    await apiLogin(request);
    const email = `outsider-${Date.now()}@test.dev`;
    const extra = await registerExtraUser("Outsider Person", email);
    try {
      const projects = await (await request.get("/api/projects")).json();
      const demo = projects.find((p: { key: string }) => p.key === "DEMO");
      const res = await request.post("/api/issues", {
        data: {
          projectId: demo.id,
          title: `Outsider Assignee ${Date.now()}`,
          assigneeId: extra.id,
        },
      });
      expect(res.status()).toBe(400);
      expect((await res.json()).error).toBe(
        "Assignee must be a member of this project"
      );
    } finally {
      await deleteUserByEmail(email);
    }
  });

  test("PUT rejects an assignee who is not a project member", async ({
    request,
  }) => {
    await apiLogin(request);
    const email = `outsider2-${Date.now()}@test.dev`;
    const extra = await registerExtraUser("Outsider Two", email);
    const issue = await createThrowawayIssue(
      request,
      `Outsider PUT ${Date.now()}`
    );
    try {
      const res = await request.put(`/api/issues/${issue.displayId}`, {
        data: { assigneeId: extra.id },
      });
      expect(res.status()).toBe(400);
      expect((await res.json()).error).toBe(
        "Assignee must be a member of this project"
      );
    } finally {
      await request.delete(`/api/issues/${issue.displayId}`);
      await deleteUserByEmail(email);
    }
  });

  test("new issue form offers project members as assignees", async ({
    page,
    request,
  }) => {
    await apiLogin(request);
    const email = `assignee-${Date.now()}@test.dev`;
    await registerExtraUser("Extra Person", email);
    try {
      await uiLogin(page);
      await page.goto("/project/DEMO/new-issue");

      // A non-member does not show up in the assignee dropdown
      const assignee = page.locator("#assigneeId");
      await assignee.click();
      await expect(
        page.getByRole("option", { name: "Extra Person", exact: true })
      ).toHaveCount(0);
      // Seeded project members do
      await expect(
        page.getByRole("option", { name: "Dev User", exact: true })
      ).toHaveCount(1);
      await page.keyboard.press("Escape");

      // Reporter defaults to the signed-in user (Admin User)
      await expect(page.locator("#reporterId")).toContainText("Admin User");

      // Assigning a member works end-to-end
      const title = `Form Assignee ${Date.now()}`;
      await page.getByLabel(/Title/i).fill(title);
      await assignee.click();
      await page.getByRole("option", { name: "Dev User" }).click();
      await page.getByRole("button", { name: "Create Issue" }).click();
      await expect(page).toHaveURL(/\/issue\/DEMO-\d+/);

      const issues = await (await request.get("/api/issues")).json();
      const mine = issues.find((i: { title: string }) => i.title === title);
      expect(mine.assignee.name).toBe("Dev User");
      // Reporter defaults to the signed-in user
      const detail = await (await request.get(`/api/issues/${mine.displayId}`)).json();
      expect(detail.reporter.name).toBe("Admin User");
      await request.delete(`/api/issues/${mine.displayId}`);
    } finally {
      await deleteUserByEmail(email);
    }
  });
});