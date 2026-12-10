import { test, expect, type APIRequestContext } from "@playwright/test";
import { apiLogin, uiLogin } from "./helpers";

async function createIssue(
  request: APIRequestContext,
  demoProjectId: string,
  data: Record<string, unknown>
) {
  const res = await request.post("/api/issues", {
    data: { projectId: demoProjectId, ...data },
  });
  expect(res.ok()).toBeTruthy();
  return res.json() as Promise<{
    id: string;
    displayId: string;
    parentIssueId: string | null;
  }>;
}

async function getDemoProjectId(request: APIRequestContext) {
  const projects = await (await request.get("/api/projects")).json();
  const demo = projects.find((p: { key: string }) => p.key === "DEMO");
  return demo.id as string;
}

test.describe("Issue Tree", () => {
  test("project page tree view nests issues under their parents", async ({
    page,
    request,
  }) => {
    await apiLogin(request);
    const projectId = await getDemoProjectId(request);
    const stamp = Date.now();

    const epic = await createIssue(request, projectId, {
      type: "EPIC",
      title: `Tree Epic ${stamp}`,
    });
    const story = await createIssue(request, projectId, {
      type: "STORY",
      title: `Tree Story ${stamp}`,
      parentIssueId: epic.id,
    });
    const subtask = await createIssue(request, projectId, {
      type: "SUBTASK",
      title: `Tree Subtask ${stamp}`,
      parentIssueId: story.id,
    });

    try {
      await uiLogin(page);
      await page.goto(`/project/DEMO?view=tree`);

      const tree = page.getByTestId("issue-tree");
      await expect(tree).toBeVisible();
      await expect(tree).toContainText(`Tree Epic ${stamp}`);

      // Depths reflect nesting: epic 0, story 1, subtask 2
      await expect(
        page.getByTestId(`tree-row-${epic.displayId}`)
      ).toHaveAttribute("data-depth", "0");
      await expect(
        page.getByTestId(`tree-row-${story.displayId}`)
      ).toHaveAttribute("data-depth", "1");
      await expect(
        page.getByTestId(`tree-row-${subtask.displayId}`)
      ).toHaveAttribute("data-depth", "2");

      // Collapsing the epic hides the whole branch
      await page
        .getByRole("button", { name: `Collapse ${epic.displayId}` })
        .click();
      await expect(
        page.getByTestId(`tree-row-${story.displayId}`)
      ).toHaveCount(0);
      await expect(tree).toContainText(`Tree Epic ${stamp}`);

      // Expanding brings it back
      await page
        .getByRole("button", { name: `Expand ${epic.displayId}` })
        .click();
      await expect(tree).toContainText(`Tree Story ${stamp}`);
      await expect(tree).toContainText(`Tree Subtask ${stamp}`);
    } finally {
      for (const issue of [epic, story, subtask]) {
        await request.delete(`/api/issues/${issue.displayId}`);
      }
    }
  });

  test("list/tree switch toggles the view", async ({ page }) => {
    await page.goto("/project/DEMO");
    await expect(page.getByTestId("issue-tree")).toHaveCount(0);

    await page.getByRole("link", { name: "Tree", exact: true }).click();
    await expect(page).toHaveURL("/project/DEMO?view=tree");
    await expect(page.getByTestId("issue-tree")).toBeVisible();

    await page.getByRole("link", { name: "List", exact: true }).click();
    await expect(page.getByTestId("issue-tree")).toHaveCount(0);
  });

  test("issue page shows nested sub-tasks at any depth", async ({
    page,
    request,
  }) => {
    await apiLogin(request);
    const projectId = await getDemoProjectId(request);
    const stamp = Date.now();

    const epic = await createIssue(request, projectId, {
      type: "EPIC",
      title: `IssueTree Page Epic ${stamp}`,
    });
    const story = await createIssue(request, projectId, {
      type: "STORY",
      title: `IssueTree Page Story ${stamp}`,
      parentIssueId: epic.id,
    });
    const subtask = await createIssue(request, projectId, {
      type: "SUBTASK",
      title: `IssueTree Page Subtask ${stamp}`,
      parentIssueId: story.id,
    });

    try {
      await page.goto(`/issue/${epic.displayId}`);
      await expect(
        page.getByTestId(`subtask-row-${story.displayId}`)
      ).toHaveAttribute("data-depth", "0");
      await expect(
        page.getByTestId(`subtask-row-${subtask.displayId}`)
      ).toHaveAttribute("data-depth", "1");
      await expect(page.getByTestId("issue-tree")).toHaveCount(0);

      // The child page links back to its parent (the story)
      await page.goto(`/issue/${subtask.displayId}`);
      await expect(page.getByText("Parent:")).toBeVisible();
      await expect(
        page.getByRole("link", { name: story.displayId })
      ).toBeVisible();
    } finally {
      for (const issue of [epic, story, subtask]) {
        await request.delete(`/api/issues/${issue.displayId}`);
      }
    }
  });

  test("new issue form can nest under an existing issue", async ({
    page,
    request,
  }) => {
    await apiLogin(request);
    const projectId = await getDemoProjectId(request);
    const stamp = Date.now();
    const parent = await createIssue(request, projectId, {
      type: "EPIC",
      title: `Tree Parent ${stamp}`,
    });

    let childDisplayId: string | null = null;
    try {
      await uiLogin(page);
      await page.goto(`/project/DEMO/new-issue`);

      const title = `Tree Child ${stamp}`;
      await page.getByLabel(/Title/i).fill(title);
      await page
        .getByLabel("Parent Issue")
        .selectOption({ label: `${parent.displayId} — Tree Parent ${stamp}` });
      await page.getByRole("button", { name: "Create Issue" }).click();
      await expect(page).toHaveURL(/\/issue\/DEMO-\d+/);

      const issues = await (await request.get("/api/issues")).json();
      const mine = issues.find((i: { title: string }) => i.title === title);
      expect(mine.parentIssueId).toBe(parent.id);
      childDisplayId = mine.displayId;

      // Detail page shows the parent link
      await page.goto(`/issue/${mine.displayId}`);
      await expect(page.getByText("Parent:")).toBeVisible();
      await page.getByRole("link", { name: parent.displayId }).click();
      await expect(page).toHaveURL(`/issue/${parent.displayId}`);
    } finally {
      if (childDisplayId) {
        await request.delete(`/api/issues/${childDisplayId}`);
      }
      await request.delete(`/api/issues/${parent.displayId}`);
    }
  });
});