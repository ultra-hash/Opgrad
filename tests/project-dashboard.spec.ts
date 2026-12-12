import {
  test,
  expect,
} from "@playwright/test";
import { apiLogin, uiLogin } from "./helpers";

test.describe("Project Dashboard", () => {
  test("anonymous visitors can view the dashboard of a public project", async ({
    page,
  }) => {
    await page.goto("/project/DEMO/dashboard");
    await expect(page.getByTestId("project-dashboard")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Dashboard"
    );
    await expect(page.getByTestId("stat-total-issues")).toBeVisible();
  });

  test("signed-in users see burndown, releases, and member workload", async ({
    page,
    request,
  }) => {
    await apiLogin(request);
    await uiLogin(page);
    await page.goto("/project/DEMO/dashboard");

    await expect(page.getByTestId("project-dashboard")).toBeVisible();

    // Headline stats
    await expect(page.getByTestId("stat-total-issues")).toContainText(/\d+/);
    await expect(page.getByTestId("stat-done")).toBeVisible();
    await expect(page.getByTestId("stat-open")).toBeVisible();
    await expect(page.getByTestId("stat-completion")).toContainText("%");

    // Sprint burndown for the seeded sprint, chart included
    const burndown = page.getByTestId("burndown-Sprint 1 — Foundation");
    await expect(burndown).toBeVisible();
    await expect(burndown.getByTestId("burndown-status-Sprint 1 — Foundation")).toContainText(
      "ACTIVE"
    );
    const chart = burndown.getByTestId("burndown-chart");
    await expect(chart).toBeVisible();
    await expect(chart.locator("svg")).toBeVisible();

    // Releases with progress rows
    await expect(page.getByTestId("dashboard-release-v1.0")).toBeVisible();
    await expect(page.getByTestId("dashboard-release-v1.1")).toBeVisible();

    // Member workload rows (seeded members; Unassigned is data-dependent)
    await expect(page.getByTestId("workload-Admin User")).toBeVisible();
    await expect(page.getByTestId("workload-Dev User")).toBeVisible();
    await expect(page.getByTestId("workload-Designer User")).toBeVisible();
  });

  test("project page offers a Dashboard tab that opens the dashboard", async ({
    page,
    request,
  }) => {
    await apiLogin(request);
    await uiLogin(page);
    await page.goto("/project/DEMO");
    await page
      .getByRole("group", { name: "Issue view" })
      .getByRole("link", { name: "Dashboard" })
      .click();
    await expect(page).toHaveURL("/project/DEMO/dashboard");
    await expect(page.getByTestId("project-dashboard")).toBeVisible();
  });

  test("private project dashboard is hidden from anonymous users", async ({
    browser,
    request,
  }) => {
    await apiLogin(request);
    const key = `PD${Date.now() % 100000}`;
    const res = await request.post("/api/projects", {
      data: { key, name: `PDash ${Date.now()}` },
    });
    expect(res.ok(), "project creation failed").toBeTruthy();
    const project = await res.json() as { id: string };

    try {
      const anon = await browser.newContext();
      try {
        const detail = await anon.request.get(`/project/${key}/dashboard`);
        expect(detail.status()).toBe(404);
      } finally {
        await anon.close();
      }
    } finally {
      await request.delete(`/api/projects/${project.id}`);
    }
  });
});