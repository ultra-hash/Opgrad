import { test, expect, type APIRequestContext } from "@playwright/test";
import "dotenv/config";
import { apiLogin } from "./helpers";

async function getDemoProjectId(request: APIRequestContext): Promise<string> {
  const res = await request.get("/api/projects");
  const projects = (await res.json()) as { id: string; key: string }[];
  const demo = projects.find((p) => p.key === "DEMO");
  if (!demo) throw new Error("DEMO project not found");
  return demo.id;
}

test.describe("Issue activity pagination", () => {
  test("starts collapsed and reveals 10 entries with Show more for the rest", async ({
    page,
    request,
  }) => {
    await apiLogin(request);
    const demoId = await getDemoProjectId(request);

    // Create a throwaway issue and generate 12 history entries
    const res = await request.post("/api/issues", {
      data: { projectId: demoId, title: `Activity ${Date.now()}` },
    });
    expect(res.ok()).toBeTruthy();
    const issue = (await res.json()) as { displayId: string };

    for (let i = 0; i < 12; i++) {
      const upd = await request.put(`/api/issues/${issue.displayId}`, {
        data: { title: `Activity ${Date.now()}-${i}` },
      });
      expect(upd.ok()).toBeTruthy();
    }

    await page.goto(`/issue/${issue.displayId}`);

    // The card starts collapsed, showing only the header with the count
    const toggle = page.getByTestId("activity-toggle");
    const entries = page.getByTestId("activity-entry");
    await expect(entries).toHaveCount(0);
    await expect(toggle).toContainText("Activity");
    await expect(toggle).toContainText("(12)");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");

    // Expand the card
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");

    await expect(entries).toHaveCount(10);

    const showMore = page.getByTestId("activity-show-more");
    await expect(showMore).toContainText("(2)");

    // Reveal the rest — Show more disappears, Show less appears
    await showMore.click();
    await expect(entries).toHaveCount(12);
    await expect(page.getByTestId("activity-show-more")).toHaveCount(0);
    const showLess = page.getByTestId("activity-show-less");
    await expect(showLess).toBeVisible();

    // Collapse back to the default page
    await showLess.click();
    await expect(entries).toHaveCount(10);
    await expect(page.getByTestId("activity-show-less")).toHaveCount(0);
    await expect(page.getByTestId("activity-show-more")).toContainText("(2)");

    // The whole card collapses/expands via its header
    await toggle.click();
    await expect(entries).toHaveCount(0);
    await expect(page.getByText("Activity", { exact: false }).first()).toBeVisible();
    await toggle.click();
    await expect(entries).toHaveCount(10);

    // Cleanup
    const del = await request.delete(`/api/issues/${issue.displayId}`);
    expect(del.ok()).toBeTruthy();
  });

  test("activity section stays visible with an empty state for new issues", async ({
    page,
    request,
  }) => {
    await apiLogin(request);
    const demoId = await getDemoProjectId(request);

    const res = await request.post("/api/issues", {
      data: { projectId: demoId, title: `No activity ${Date.now()}` },
    });
    expect(res.ok()).toBeTruthy();
    const issue = (await res.json()) as { displayId: string };

    await page.goto(`/issue/${issue.displayId}`);

    // The card header is always visible, but the section starts collapsed
    await expect(page.getByText("Activity", { exact: true })).toBeVisible();
    await expect(page.getByTestId("activity-empty")).toHaveCount(0);
    await expect(page.getByTestId("activity-entry")).toHaveCount(0);

    // Expanding reveals the empty state; collapsing hides it again
    await page.getByTestId("activity-toggle").click();
    await expect(page.getByTestId("activity-empty")).toBeVisible();
    await page.getByTestId("activity-toggle").click();
    await expect(page.getByTestId("activity-empty")).toHaveCount(0);

    // Cleanup
    const del = await request.delete(`/api/issues/${issue.displayId}`);
    expect(del.ok()).toBeTruthy();
  });
});