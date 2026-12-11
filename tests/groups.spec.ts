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
  expect(res.ok).toBeTruthy();
  return res.json() as Promise<{ id: string }>;
}

async function createProject(
  request: APIRequestContext,
  name: string,
  key: string
) {
  const res = await request.post("/api/projects", { data: { key, name } });
  expect(res.ok()).toBeTruthy();
  return res.json() as Promise<{ id: string; key: string }>;
}

test.describe("Groups", () => {
  test.describe("API", () => {
    test("creating a project creates its default group", async ({ request }) => {
      await apiLogin(request);
      const name = `Grouped ${Date.now()}`;
      const project = await createProject(request, name, `G${Date.now() % 100000}`);
      try {
        const groups = await (
          await request.get(`/api/groups?projectId=${project.id}`)
        ).json();
        expect(groups).toHaveLength(1);
        expect(groups[0].name).toBe(`${name} Team`);
        expect(groups[0].isDefault).toBe(true);
      } finally {
        await request.delete(`/api/projects/${project.id}`);
      }
    });

    test("member mutations require authentication", async ({ request }) => {
      // Use the DEMO project's group
      const demoProjects = await (await request.get("/api/projects")).json();
      const demo = demoProjects.find((p: { key: string }) => p.key === "DEMO");
      const demoGroups = await (
        await request.get(`/api/groups?projectId=${demo.id}`)
      ).json();
      expect(demoGroups.length).toBeGreaterThan(0);

      const add = await request.post(`/api/groups/${demoGroups[0].id}/members`, {
        data: { userId: "00000000-0000-4000-8000-000000000001" },
      });
      expect(add.status()).toBe(401);
    });

    test("add and remove group members", async ({ request }) => {
      await apiLogin(request);
      const email = `group-${Date.now()}@test.dev`;
      const extra = await registerExtraUser("Group Person", email);

      // Find the DEMO group
      const demoProjects = await (await request.get("/api/projects")).json();
      const demo = demoProjects.find((p: { key: string }) => p.key === "DEMO");
      const demoGroups = await (
        await request.get(`/api/groups?projectId=${demo.id}`)
      ).json();
      const groupId = demoGroups[0].id as string;

      try {
        // Add
        const add = await request.post(`/api/groups/${groupId}/members`, {
          data: { userId: extra.id },
        });
        expect(add.status()).toBe(201);

        let groups = await (
          await request.get(`/api/groups?projectId=${demo.id}`)
        ).json();
        const memberIds = groups[0].members.map((m: { user: { id: string } }) => m.user.id);
        expect(memberIds).toContain(extra.id);

        // Duplicate add → 409
        const dup = await request.post(`/api/groups/${groupId}/members`, {
          data: { userId: extra.id },
        });
        expect(dup.status()).toBe(409);

        // Remove
        const del = await request.delete(
          `/api/groups/${groupId}/members/${extra.id}`
        );
        expect(del.ok()).toBeTruthy();

        groups = await (
          await request.get(`/api/groups?projectId=${demo.id}`)
        ).json();
        const remaining = groups[0].members.map((m: { user: { id: string } }) => m.user.id);
        expect(remaining).not.toContain(extra.id);

        // Remove again → 404
        const again = await request.delete(
          `/api/groups/${groupId}/members/${extra.id}`
        );
        expect(again.status()).toBe(404);
      } finally {
        await deleteUserByEmail(email);
      }
    });

    test("adding to a nonexistent group or user returns 404", async ({
      request,
    }) => {
      await apiLogin(request);
      const demoProjects = await (await request.get("/api/projects")).json();
      const demo = demoProjects.find((p: { key: string }) => p.key === "DEMO");
      const demoGroups = await (
        await request.get(`/api/groups?projectId=${demo.id}`)
      ).json();
      const groupId = demoGroups[0].id as string;

      const ghostGroup = await request.post(
        "/api/groups/00000000-0000-4000-8000-000000000009/members",
        { data: { userId: "00000000-0000-4000-8000-000000000001" } }
      );
      expect(ghostGroup.status()).toBe(404);

      const ghostUser = await request.post(`/api/groups/${groupId}/members`, {
        data: { userId: "00000000-0000-4000-8000-000000000002" },
      });
      expect(ghostUser.status()).toBe(404);
    });
  });

  test.describe("UI", () => {
    test("project page shows the default group and members can be managed", async ({
      page,
      request,
    }) => {
      await apiLogin(request);
      const email = `groupui-${Date.now()}@test.dev`;
      await registerExtraUser("Group UI Person", email);

      try {
        await uiLogin(page);
        await page.goto("/project/DEMO/settings");

        // The seeded default group is visible with its members
        const card = page.getByTestId("group-Opgrad Demo Team");
        await expect(card).toBeVisible();
        await expect(card.getByText("default", { exact: true })).toBeVisible();
        await expect(card.getByText("Admin User")).toBeVisible();
        await expect(card.getByText("Dev User")).toBeVisible();
        await expect(card.getByText("Designer User")).toBeVisible();

        // Add the extra user (assert in the member list, not the add-select)
        const memberItem = card.locator("li", { hasText: "Group UI Person" });
        await card.getByLabel("Add member to Opgrad Demo Team").click();
        await page.getByRole("option", { name: "Group UI Person" }).click();
        await card.getByRole("button", { name: "Add" }).click();
        await expect(memberItem).toBeVisible();

        // Remove them again
        await card
          .getByRole("button", { name: "Remove Group UI Person from Opgrad Demo Team" })
          .click();
        await page.getByTestId("confirm-dialog-action").click();
        await expect(memberItem).toHaveCount(0);
      } finally {
        await deleteUserByEmail(email);
      }
    });

    test("project page sidebar lists members from the default group", async ({
      page,
      request,
    }) => {
      await apiLogin(request);
      const name = `Sidebar ${Date.now()}`;
      const key = `SB${Date.now() % 100000}`;
      const project = await createProject(request, name, key);
      const email = `sidebar-${Date.now()}@test.dev`;
      const extra = await registerExtraUser("Sidebar Person", email);

      try {
        const groups = (await (
          await request.get(`/api/groups?projectId=${project.id}`)
        ).json()) as { id: string; isDefault: boolean }[];
        const defaultGroup = groups.find((g) => g.isDefault)!;

        await uiLogin(page);
        await page.goto(`/project/${key}`);
        const sidebar = page.locator("aside");

        // The lead (project creator) is auto-added to the default group
        await expect(sidebar.getByText("Members (1)")).toBeVisible();
        await expect(sidebar.getByText(`${name} Team`)).toBeVisible();
        await expect(sidebar.getByText("Admin User")).toBeVisible();

        // Sidebar membership is driven by the group, not project membership
        const add = await request.post(`/api/groups/${defaultGroup.id}/members`, {
          data: { userId: extra.id },
        });
        expect(add.ok()).toBeTruthy();

        await page.reload();
        await expect(sidebar.getByText("Members (2)")).toBeVisible();
        await expect(sidebar.getByText("Sidebar Person")).toBeVisible();
      } finally {
        await deleteUserByEmail(email);
        await request.delete(`/api/projects/${project.id}`);
      }
    });

    test("anonymous visitors see groups read-only", async ({ page }) => {
      await page.goto("/project/DEMO/settings");
      await expect(page.getByTestId("group-Opgrad Demo Team")).toBeVisible();
      await expect(
        page.getByLabel("Add member to Opgrad Demo Team")
      ).toHaveCount(0);
    });
  });
});