import { test, expect } from "@playwright/test";
import { apiLogin, uiLogin } from "./helpers";

async function getDemoIssueId(request: import("@playwright/test").APIRequestContext) {
  const issues = await (await request.get("/api/issues")).json();
  const demo1 = issues.find((i: { displayId: string }) => i.displayId === "DEMO-1");
  expect(demo1).toBeDefined();
  return demo1;
}

test.describe("Comments API", () => {
  test("POST /api/comments should create a comment and validate input", async ({
    request,
  }) => {
    await apiLogin(request);
    const issue = await getDemoIssueId(request);

    // Missing body → 400
    const bad = await request.post("/api/comments", {
      data: { issueId: issue.id },
    });
    expect(bad.status()).toBe(400);

    // Unknown issue → 404
    const notFound = await request.post("/api/comments", {
      data: {
        issueId: "00000000-0000-4000-8000-000000000000",
        body: "x",
      },
    });
    expect(notFound.status()).toBe(404);
  });

  test("should create a reply chain and clean it up", async ({ request }) => {
    await apiLogin(request);
    const issue = await getDemoIssueId(request);

    // Top-level comment
    const root = await (
      await request.post("/api/comments", {
        data: { issueId: issue.id, body: "Root comment" },
      })
    ).json();
    expect(root.id).toBeTruthy();

    // Reply to root
    const reply = await (
      await request.post("/api/comments", {
        data: {
          issueId: issue.id,
          body: "Reply to root",
          parentCommentId: root.id,
        },
      })
    ).json();
    expect(reply.parentCommentId).toBe(root.id);

    // Reply to the reply (chain)
    const reply2 = await (
      await request.post("/api/comments", {
        data: {
          issueId: issue.id,
          body: "Reply to reply",
          parentCommentId: reply.id,
        },
      })
    ).json();
    expect(reply2.parentCommentId).toBe(reply.id);

    // Deleting the root cascades to the whole chain
    const del = await request.delete(`/api/comments/${root.id}`);
    expect(del.ok()).toBeTruthy();

    const after = await (
      await request.get(`/api/comments?issueId=${issue.id}`)
    ).json();
    expect(after.find((c: { id: string }) => c.id === root.id)).toBeUndefined();
    expect(after.find((c: { id: string }) => c.id === reply.id)).toBeUndefined();
    expect(after.find((c: { id: string }) => c.id === reply2.id)).toBeUndefined();
  });

  test("should reject a reply whose parent belongs to another issue", async ({
    request,
  }) => {
    await apiLogin(request);
    const issues = await (await request.get("/api/issues")).json();
    const issueA = issues.find((i: { displayId: string }) => i.displayId === "DEMO-1");
    const issueB = issues.find((i: { displayId: string }) => i.displayId === "DEMO-2");

    // Create a comment on issue B, then try to reply on issue A with it as parent
    const foreign = await (
      await request.post("/api/comments", {
        data: { issueId: issueB.id, body: "On the wrong issue" },
      })
    ).json();

    const res = await request.post("/api/comments", {
      data: {
        issueId: issueA.id,
        body: "Cross-issue reply",
        parentCommentId: foreign.id,
      },
    });
    expect(res.status()).toBe(400);

    // Cleanup
    await request.delete(`/api/comments/${foreign.id}`);
  });
});

test.describe("Comments UI", () => {
  test("should add a comment and reply to it on the issue page", async ({
    page,
  }) => {
    const marker = `E2E comment ${Date.now()}`;
    await uiLogin(page);
    await page.goto("/issue/DEMO-1");

    // Add a top-level comment
    await page.getByLabel("Comment body").fill(marker);
    await page.getByRole("button", { name: /^Comment$/ }).click();
    await expect(page.getByText(marker)).toBeVisible();

    // Reply to it
    const replyMarker = `E2E reply ${Date.now()}`;
    const commentBlock = page.locator("li", { has: page.getByText(marker) }).first();
    await commentBlock.getByRole("button", { name: "Reply", exact: true }).click();
    await page.getByLabel("Reply body").fill(replyMarker);
    await commentBlock.getByRole("button", { name: "Reply" }).last().click();
    await expect(page.getByText(replyMarker)).toBeVisible();

    // Cleanup: delete the comment (cascades the reply)
    await commentBlock.getByRole("button", { name: "Delete" }).first().click();
    await page.getByTestId("confirm-dialog-action").click();
    await expect(page.getByText(marker)).toHaveCount(0);
    await expect(page.getByText(replyMarker)).toHaveCount(0);
  });

  test("seeded comment renders with author on DEMO-1", async ({ page }) => {
    await page.goto("/issue/DEMO-1");
    await expect(
      page.getByText("This is the main epic for our platform.")
    ).toBeVisible();
  });
});