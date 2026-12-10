import {
  test,
  expect,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import { apiLogin, uiLogin } from "./helpers";

/** Auto-accept every confirm() dialog. */
function acceptDialogs(page: Page) {
  page.on("dialog", (dialog) => dialog.accept());
}

async function getDemoProjectId(request: APIRequestContext): Promise<string> {
  const projects = await (await request.get("/api/projects")).json();
  const demo = projects.find((p: { key: string }) => p.key === "DEMO");
  expect(demo).toBeDefined();
  return demo.id as string;
}

async function createSprintViaApi(
  request: APIRequestContext,
  data: Record<string, unknown>
) {
  const projectId = await getDemoProjectId(request);
  const res = await request.post("/api/sprints", {
    data: { projectId, ...data },
  });
  expect(res.ok()).toBeTruthy();
  return res.json() as Promise<{ id: string; name: string; status: string }>;
}

test.describe("Sprint CRUD", () => {
  test.describe("API", () => {
    test("POST /api/sprints requires authentication", async ({ request }) => {
      const projectId = await getDemoProjectId(request);
      const res = await request.post("/api/sprints", {
        data: { projectId, name: "Nope" },
      });
      expect(res.status()).toBe(401);
    });

    test("POST creates a sprint with a planning status", async ({ request }) => {
      await apiLogin(request);
      const name = `API Sprint ${Date.now()}`;
      const sprint = await createSprintViaApi(request, {
        name,
        startDate: "2026-01-05",
        endDate: "2026-01-19",
        goal: "Ship it",
      });
      try {
        expect(sprint.name).toBe(name);
        expect(sprint.status).toBe("PLANNING");
      } finally {
        await request.delete(`/api/sprints/${sprint.id}`);
      }
    });

    test("POST rejects an end date before the start date", async ({
      request,
    }) => {
      await apiLogin(request);
      const projectId = await getDemoProjectId(request);
      const res = await request.post("/api/sprints", {
        data: {
          projectId,
          name: `Bad Dates ${Date.now()}`,
          startDate: "2026-01-19",
          endDate: "2026-01-05",
        },
      });
      expect(res.status()).toBe(400);
    });

    test("POST to a nonexistent project returns 404", async ({ request }) => {
      await apiLogin(request);
      const res = await request.post("/api/sprints", {
        data: {
          projectId: "00000000-0000-4000-8000-000000000001",
          name: "Ghost Sprint",
        },
      });
      expect(res.status()).toBe(404);
    });

    test("PUT updates name, status, and dates", async ({ request }) => {
      await apiLogin(request);
      const sprint = await createSprintViaApi(request, {
        name: `Before ${Date.now()}`,
      });
      try {
        const renamed = `After ${Date.now()}`;
        const res = await request.put(`/api/sprints/${sprint.id}`, {
          data: {
            name: renamed,
            status: "ACTIVE",
            startDate: "2026-02-01",
            endDate: "2026-02-14",
          },
        });
        expect(res.ok()).toBeTruthy();
        const updated = await res.json();
        expect(updated.name).toBe(renamed);
        expect(updated.status).toBe("ACTIVE");
        expect(updated.startDate).toBeTruthy();
        expect(updated.endDate).toBeTruthy();
      } finally {
        await request.delete(`/api/sprints/${sprint.id}`);
      }
    });

    test("PUT requires authentication", async ({ request }) => {
      await apiLogin(request);
      const sprint = await createSprintViaApi(request, { name: "Auth Check" });
      // Raw fetch without the session cookie
      const res = await fetch(`http://localhost:3000/api/sprints/${sprint.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Hacked" }),
      });
      expect(res.status).toBe(401);
      await request.delete(`/api/sprints/${sprint.id}`);
    });

    test("DELETE removes the sprint and 404s on re-delete", async ({
      request,
    }) => {
      await apiLogin(request);
      const sprint = await createSprintViaApi(request, {
        name: `Delete Me ${Date.now()}`,
      });
      const del = await request.delete(`/api/sprints/${sprint.id}`);
      expect(del.ok()).toBeTruthy();

      const again = await request.delete(`/api/sprints/${sprint.id}`);
      expect(again.status()).toBe(404);
    });
  });

  test.describe("UI", () => {
    test("create, edit, and delete a sprint from the project page", async ({
      page,
      request,
    }) => {
      await apiLogin(request);
      await uiLogin(page);
      await page.goto("/project/DEMO");

      const name = `UI Sprint ${Date.now()}`;

      // Create
      await page.getByRole("button", { name: "+ New Sprint" }).click();
      const form = page.getByTestId("sprint-form");
      await form.getByLabel("Name").fill(name);
      await form.getByLabel(/Goal/).fill("Test the panel");
      await form.getByRole("button", { name: "Create Sprint" }).click();
      await expect(page.getByText(name)).toBeVisible();

      // Edit (rename + status)
      await page.getByRole("button", { name: `Edit ${name}` }).click();
      const renamed = `${name} v2`;
      await form.getByLabel("Name").fill(renamed);
      await form.getByLabel("Status", { exact: true }).selectOption("ACTIVE");
      await form.getByRole("button", { name: "Save Changes" }).click();
      await expect(page.getByText(renamed)).toBeVisible();
      await expect(page.getByText(name, { exact: true })).toHaveCount(0);

      // Delete
      acceptDialogs(page);
      await page.getByRole("button", { name: `Delete ${renamed}` }).click();
      await expect(page.getByText(renamed)).toHaveCount(0);
    });

    test("validation blocks an invalid date range", async ({ page }) => {
      await apiLogin(page.request); // browser shares the session cookie
      await page.goto("/project/DEMO");

      await page.getByRole("button", { name: "+ New Sprint" }).click();
      const form = page.getByTestId("sprint-form");
      await form.getByLabel("Name", { exact: true }).fill(`Bad Range ${Date.now()}`);
      await form.getByLabel("Start date").fill("2026-01-19");
      await form.getByLabel("End date").fill("2026-01-05");
      await form.getByRole("button", { name: "Create Sprint" }).click();
      await expect(
        page.getByText("End date must be on or after the start date")
      ).toBeVisible();
    });

    test("anonymous visitors see sprints read-only", async ({ page }) => {
      await page.goto("/project/DEMO");
      await expect(page.getByRole("button", { name: "+ New Sprint" })).toHaveCount(0);
      // Seeded sprint should still be visible
      await expect(page.getByText("Sprint 1 — Foundation")).toBeVisible();
    });
  });
});