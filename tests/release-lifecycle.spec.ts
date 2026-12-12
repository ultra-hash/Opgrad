import { test, expect, type APIRequestContext } from "@playwright/test";
import { Client } from "pg";
import "dotenv/config";
import { apiLogin, revealAll } from "./helpers";

const BASE = "http://localhost:3000";

async function getDemoProjectId(request: APIRequestContext): Promise<string> {
  const res = await request.get("/api/projects");
  const projects = (await res.json()) as { id: string; key: string }[];
  const demo = projects.find((p) => p.key === "DEMO");
  if (!demo) throw new Error("DEMO project not found");
  return demo.id;
}

async function createRelease(
  request: APIRequestContext,
  name: string,
  projectId?: string
) {
  const pid = projectId ?? (await getDemoProjectId(request));
  const res = await request.post("/api/releases", {
    data: { projectId: pid, name },
  });
  expect(res.ok, `create release ${name}`).toBeTruthy();
  return res.json() as Promise<{ id: string; status: string; releasedAt: string | null }>;
}

/**
 * Shipped releases cannot be deleted through the API (by design), so tests
 * that advance a release past PLANNED clean up straight from the database.
 */
async function deleteReleasesByIds(ids: string[]) {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    for (const id of ids) {
      await client.query('DELETE FROM "ReleaseHistory" WHERE "releaseId" = $1', [id]);
      await client.query('DELETE FROM "Issue" WHERE "releaseId" = $1', [id]);
      await client.query('DELETE FROM "Release" WHERE id = $1', [id]);
    }
  } finally {
    await client.end();
  }
}

async function deleteUserByEmail(email: string) {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query('DELETE FROM "User" WHERE email = $1', [email]);
  } finally {
    await client.end();
  }
}

async function registerExtraUser(name: string, email: string) {
  const res = await fetch(`${BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password: "password" }),
  });
  expect(res.ok, "register should succeed").toBeTruthy();
  return res.json() as Promise<{ id: string }>;
}

function setStatus(request: APIRequestContext, id: string, status: string) {
  return request.put(`/api/releases/${id}/status`, { data: { status } });
}

test.describe("Release Lifecycle", () => {
  test("follows PLANNED → IN_PROGRESS → RELEASED → CLOSED and records history", async ({
    request,
  }) => {
    await apiLogin(request);
    const name = `v-life-${Date.now()}`;
    const release = await createRelease(request, name);
    expect(release.status).toBe("PLANNED");

    // Start
    let res = await setStatus(request, release.id, "IN_PROGRESS");
    expect(res.ok()).toBeTruthy();
    expect((await res.json()).status).toBe("IN_PROGRESS");

    // Cut: stamps releasedAt
    res = await setStatus(request, release.id, "RELEASED");
    expect(res.ok()).toBeTruthy();
    const cut = await res.json();
    expect(cut.status).toBe("RELEASED");
    expect(cut.releasedAt).not.toBeNull();

    // Close
    res = await setStatus(request, release.id, "CLOSED");
    expect(res.ok()).toBeTruthy();
    expect((await res.json()).status).toBe("CLOSED");

    // CLOSED is terminal
    res = await setStatus(request, release.id, "IN_PROGRESS");
    expect(res.status()).toBe(409);

    // Shipped releases cannot be edited or deleted
    const edit = await request.put(`/api/releases/${release.id}`, {
      data: { name: `${name}-renamed` },
    });
    expect(edit.status()).toBe(409);
    const del = await request.delete(`/api/releases/${release.id}`);
    expect(del.status()).toBe(409);

    await deleteReleasesByIds([release.id]);
  });

  test("records every transition in ReleaseHistory (visible on the detail page)", async ({
    page,
  }) => {
    await apiLogin(page.request);
    // A throwaway project keeps this test away from DEMO's single
    // in-progress release, which parallel tests also exercise
    const key = `TR${Date.now() % 1000000}`;
    const projRes = await page.request.post("/api/projects", {
      data: { name: `Trail ${Date.now()}`, key },
    });
    expect(projRes.ok(), "create throwaway project").toBeTruthy();
    const project = (await projRes.json()) as { id: string };
    const name = `v-trail-${Date.now()}`;
    const release = await createRelease(page.request, name, project.id);

    await setStatus(page.request, release.id, "IN_PROGRESS");
    await setStatus(page.request, release.id, "RELEASED");

    await page.goto(`/project/${key}/releases/${release.id}`);
  await revealAll(page);
    const trail = page.getByTestId("release-history");
    await expect(trail).toBeVisible();
    const entries = trail.getByTestId("release-history-entry");
    // Creation + start + cut = 3 entries, newest first
    await expect(entries).toHaveCount(3);
    await expect(entries.first()).toContainText("moved status from IN_PROGRESS to RELEASED");
    await expect(entries.nth(2)).toContainText("set status to PLANNED");

    // The throwaway project cascades to its releases and history
    const delProj = await page.request.delete(`/api/projects/${project.id}`);
    expect(delProj.ok()).toBeTruthy();
  });

  test("rejects transitions that skip states", async ({ request }) => {
    await apiLogin(request);
    const name = `v-skip-${Date.now()}`;
    const release = await createRelease(request, name);

    let res = await setStatus(request, release.id, "RELEASED");
    expect(res.status()).toBe(409);
    res = await setStatus(request, release.id, "CLOSED");
    expect(res.status()).toBe(409);

    // Unknown status value
    res = await setStatus(request, release.id, "SHIPPED");
    expect(res.status()).toBe(400);

    // Still PLANNED, so cleanup through the API works
    const del = await request.delete(`/api/releases/${release.id}`);
    expect(del.ok()).toBeTruthy();
  });

  test("only the project lead or a site admin can transition releases", async ({
    request,
  }) => {
    const email = `lifecycle-lead-${Date.now()}@opgrad.dev`;
    const extra = await registerExtraUser("Lifecycle Person", email);

    // The admin sets up a throwaway project and makes the newcomer a member
    await apiLogin(request);
    const key = `LL${Date.now() % 1000000}`;
    const projRes = await request.post("/api/projects", {
      data: { name: `Lifecycle ${Date.now()}`, key },
    });
    expect(projRes.ok(), "create throwaway project").toBeTruthy();
    const project = (await projRes.json()) as { id: string };

    const groups = (await (
      await request.get(`/api/groups?projectId=${project.id}`)
    ).json()) as { id: string }[];
    const add = await request.post(`/api/groups/${groups[0].id}/members`, {
      data: { userId: extra.id },
    });
    expect(add.ok(), "group membership failed").toBeTruthy();

    // Switch over to the member's session
    await apiLogin(request, email);

    // Regular members may create releases…
    const release = await createRelease(
      request,
      `v-lead-${Date.now()}`,
      project.id
    );

    // …but not move them through the lifecycle
    const res = await setStatus(request, release.id, "IN_PROGRESS");
    expect(res.status()).toBe(403);

    // Cleanup: the release is still PLANNED so the member can delete it…
    const del = await request.delete(`/api/releases/${release.id}`);
    expect(del.ok()).toBeTruthy();
    // …then the admin removes the throwaway project and user
    await apiLogin(request);
    const delProj = await request.delete(`/api/projects/${project.id}`);
    expect(delProj.ok()).toBeTruthy();
    await deleteUserByEmail(email);
  });

  test("only one release can be in progress per project", async ({ request }) => {
    await apiLogin(request);
    // Use a throwaway project so parallel tests touching DEMO releases
    // can't race with the single-in-progress constraint.
    const key = `SP${Date.now() % 1000000}`;
    const projRes = await request.post("/api/projects", {
      data: { name: `Inflight ${Date.now()}`, key },
    });
    expect(projRes.ok(), "create throwaway project").toBeTruthy();
    const project = (await projRes.json()) as { id: string };

    const a = await createRelease(request, `v-inflight-a-${Date.now()}`, project.id);
    const b = await createRelease(request, `v-inflight-b-${Date.now()}`, project.id);

    let res = await setStatus(request, a.id, "IN_PROGRESS");
    expect(res.ok()).toBeTruthy();

    res = await setStatus(request, b.id, "IN_PROGRESS");
    expect(res.status()).toBe(409);

    // Clean up: deleting the project cascades to its releases
    const delProj = await request.delete(`/api/projects/${project.id}`);
    expect(delProj.ok()).toBeTruthy();
  });

  test("shipped releases reject new issue tags, planned ones accept them", async ({
    request,
  }) => {
    await apiLogin(request);
    const projects = await (await request.get("/api/projects")).json();
    const demo = projects.find((p: { key: string }) => p.key === "DEMO");

    const issueRes = await request.post("/api/issues", {
      data: { projectId: demo.id, title: `Lifecycle tag ${Date.now()}` },
    });
    const issue = await issueRes.json();

    const releases = (await (
      await request.get("/api/releases?projectId=")
    ).json()) as { id: string; name: string }[];
    const v10 = releases.find((r) => r.name === "v1.0")!; // RELEASED
    const v11 = releases.find((r) => r.name === "v1.1")!; // PLANNED

    // Tagging a shipped release → 409
    let res = await request.put(`/api/issues/${issue.displayId}`, {
      data: { releaseId: v10.id },
    });
    expect(res.status()).toBe(409);

    // Tagging a planned release → fine
    res = await request.put(`/api/issues/${issue.displayId}`, {
      data: { releaseId: v11.id },
    });
    expect(res.ok()).toBeTruthy();

    // Untagging is always allowed
    res = await request.put(`/api/issues/${issue.displayId}`, {
      data: { releaseId: null },
    });
    expect(res.ok()).toBeTruthy();

    await request.delete(`/api/issues/${issue.displayId}`);
  });

  test("releases page shows lifecycle actions to the lead", async ({ page }) => {
    await apiLogin(page.request);
    const name = `v-ui-life-${Date.now()}`;
    const release = await createRelease(page.request, name);

    await page.goto("/project/DEMO?view=releases");
    const row = page.getByTestId(`release-${name}`);
    await expect(row.getByTestId(`release-status-${name}`)).toHaveText("Planned");

    // Start → chip flips to In progress
    await page.getByRole("button", { name: `Start ${name}` }).click();
    await expect(row.getByTestId(`release-status-${name}`)).toHaveText("In progress");

    // Cut release (confirmation dialog) → Released
    await page.getByRole("button", { name: `Cut release ${name}` }).click();
    await page.getByTestId("confirm-dialog-action").click();
    await expect(row.getByTestId(`release-status-${name}`)).toHaveText("Released");

    // No delete/edit buttons for a released row
    await expect(page.getByRole("button", { name: `Delete ${name}` })).toHaveCount(0);

    await deleteReleasesByIds([release.id]);
  });
});
