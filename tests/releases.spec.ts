import { test, expect, type APIRequestContext } from "@playwright/test";
import { apiLogin } from "./helpers";

const BASE = "http://localhost:3000";

async function login(request: APIRequestContext) {
  await apiLogin(request);
}

async function getDemoProjectId(request: APIRequestContext): Promise<string> {
  const res = await request.get("/api/projects");
  const projects = (await res.json()) as { id: string; key: string }[];
  const demo = projects.find((p) => p.key === "DEMO");
  if (!demo) throw new Error("DEMO project not found");
  return demo.id;
}

async function createThrowawayIssue(
  request: APIRequestContext,
  title: string
): Promise<{ id: string; displayId: string }> {
  const projectId = await getDemoProjectId(request);
  const res = await request.post("/api/issues", {
    data: { projectId, title },
  });
  expect(res.ok, "throwaway issue creation").toBeTruthy();
  return res.json();
}

test.describe("Releases", () => {
  test("POST requires authentication", async ({ request }) => {
    const projectId = await getDemoProjectId(request);
    const res = await fetch(`${BASE}/api/releases`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, name: `Unauth ${Date.now()}` }),
    });
    expect(res.status).toBe(401);
  });

  test("creates a release, rejects duplicate names and unknown projects", async ({
    request,
  }) => {
    await login(request);
    const projectId = await getDemoProjectId(request);
    const name = `v-test-${Date.now()}`;

    const res = await request.post("/api/releases", {
      data: { projectId, name, description: "Test release" },
    });
    expect(res.ok, "create release").toBeTruthy();
    const release = (await res.json()) as { id: string; name: string };
    expect(release.name).toBe(name);

    // Duplicate name in the same project → 409
    const dup = await request.post("/api/releases", {
      data: { projectId, name },
    });
    expect(dup.status()).toBe(409);

    // Unknown project → 404
    const ghost = await request.post("/api/releases", {
      data: { projectId: "00000000-0000-0000-0000-000000000000", name: "ghost" },
    });
    expect(ghost.status()).toBe(404);

    // Cleanup
    const del = await request.delete(`/api/releases/${release.id}`);
    expect(del.ok()).toBeTruthy();
  });

  test("tagging an issue records history with release names", async ({
    request,
  }) => {
    await login(request);
    const issue = await createThrowawayIssue(
      request,
      `Release tag ${Date.now()}`
    );

    // Seed release v1.1 (planned) exists for the DEMO project
    const relRes = await request.get("/api/releases?projectId=");
    const releases = (await relRes.json()) as { id: string; name: string }[];
    const v11 = releases.find((r) => r.name === "v1.1");
    expect(v11, "seeded v1.1 release").toBeTruthy();

    // Tag with v1.1
    let res = await request.put(`/api/issues/${issue.displayId}`, {
      data: { releaseId: v11!.id },
    });
    expect(res.ok()).toBeTruthy();
    expect((await res.json()).releaseId).toBe(v11!.id);

    // Unknown release → 404
    const bad = await request.put(`/api/issues/${issue.displayId}`, {
      data: { releaseId: "00000000-0000-0000-0000-000000000000" },
    });
    expect(bad.status()).toBe(404);

    // History tracked the change by name
    const detail = await (
      await request.get(`/api/issues/${issue.displayId}`)
    ).json();
    const history = detail.history as { field: string; oldValue: string | null; newValue: string | null }[];
    const tag = history.find((h) => h.field === "release");
    expect(tag).toBeTruthy();
    expect(tag!.oldValue).toBeNull();
    expect(tag!.newValue).toBe("v1.1");

    // Clear the tag
    res = await request.put(`/api/issues/${issue.displayId}`, {
      data: { releaseId: null },
    });
    expect(res.ok()).toBeTruthy();
    const cleared = await (
      await request.get(`/api/issues/${issue.displayId}`)
    ).json();
    expect(cleared.releaseId).toBeNull();

    // Cleanup
    await request.delete(`/api/issues/${issue.displayId}`);
  });

  test("deleting a release untaggs its issues without deleting them", async ({
    request,
  }) => {
    await login(request);
    const projectId = await getDemoProjectId(request);
    const issue = await createThrowawayIssue(
      request,
      `Release del ${Date.now()}`
    );

    const created = await (
      await request.post("/api/releases", {
        data: { projectId, name: `v-del-${Date.now()}` },
      })
    ).json();

    const put = await request.put(`/api/issues/${issue.displayId}`, {
      data: { releaseId: created.id },
    });
    expect(put.ok()).toBeTruthy();

    const del = await request.delete(`/api/releases/${created.id}`);
    expect(del.ok()).toBeTruthy();

    // Issue still exists but lost its tag
    const detail = await (
      await request.get(`/api/issues/${issue.displayId}`)
    ).json();
    expect(detail.releaseId).toBeNull();

    // Ghost release → 404
    const ghost = await request.delete(
      "/api/releases/00000000-0000-0000-0000-000000000000"
    );
    expect(ghost.status()).toBe(404);

    await request.delete(`/api/issues/${issue.displayId}`);
  });

  test("releases page lets a signed-in user create a release", async ({
    page,
  }) => {
    await login(page.request);
    const name = `v-ui-${Date.now()}`;

    await page.goto("/project/DEMO/releases");
    await page.getByRole("button", { name: "+ New Release" }).click();
    await page.getByLabel("Name").fill(name);
    await page.getByRole("button", { name: "Create Release" }).click();

    await expect(page.getByTestId(`release-${name}`)).toBeVisible();
  });

  test("issue page release select tags and persists the value", async ({
    page,
  }) => {
    await login(page.request);
    const issue = await createThrowawayIssue(
      page.request,
      `Release UI ${Date.now()}`
    );

    await page.goto(`/issue/${issue.displayId}`);
    const trigger = page.getByLabel(`Release for ${issue.displayId}`);
    await expect(trigger).toBeVisible();

    // Pick v1.1 (planned) from the dropdown; v1.0 is shipped and disabled
    await trigger.click();
    await page.getByRole("option", { name: /v1\.1/ }).click();

    await page.getByTestId("activity-toggle").click();
    await expect(page.getByTestId("activity-entry").filter({ hasText: "v1.1" }).first()).toBeVisible();

    // Value persists after reload
    await page.reload();
    await expect(
      page.getByLabel(`Release for ${issue.displayId}`)
    ).toContainText("v1.1");

    // Cleanup (must use page.request — it holds the session cookies)
    await page.request.delete(`/api/issues/${issue.displayId}`);
  });

  test("release detail page lists the tagged issues in one place", async ({
    page,
  }) => {
    await page.goto("/project/DEMO/releases");
    // Seeded v1.0 exists; DEMO-2 is tagged with it
    await page.getByTestId("release-v1.0").getByRole("link").click();

    await expect(page.getByRole("heading", { name: "v1.0", exact: true })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "User Authentication" })
    ).toBeVisible();
  });

  test("new issue form offers pre-created releases but not shipped ones", async ({ page }) => {
    await login(page.request);
    await page.goto("/project/DEMO/new-issue");
    await page.locator("#releaseId").click();
    await expect(page.getByRole("option", { name: "No release" })).toBeTruthy();
    await expect(page.getByRole("option", { name: /v1\.1/ })).toBeTruthy();
    // v1.0 is RELEASED, so it must not be offered for tagging
    await expect(page.getByRole("option", { name: /v1\.0/ })).toHaveCount(0);
    await page.keyboard.press("Escape");
  });

  test("anonymous visitors see the release but cannot tag", async ({ page }) => {
    await page.goto("/issue/DEMO-2");
    // Release name is displayed as plain text, not a select
    await expect(page.getByText("v1.0").first()).toBeVisible();
    await expect(page.getByLabel("Release for DEMO-2")).toHaveCount(0);
  });
});