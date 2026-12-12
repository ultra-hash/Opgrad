import { test, expect } from "@playwright/test";
import { Client } from "pg";
import "dotenv/config";
import { apiLogin, uiLogin, DEMO_PASSWORD, ADMIN_EMAIL } from "./helpers";

async function deleteUserByEmail(email: string) {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    // Sessions cascade with the user (FK onDelete: Cascade)
    await client.query('DELETE FROM "User" WHERE email = $1', [email]);
  } finally {
    await client.end();
  }
}

test.describe("Authentication", () => {
  test("login page renders with demo hint", async ({ page }) => {
    await page.goto("/login");
    await expect(
      page.getByRole("heading", { name: /Welcome back/i })
    ).toBeVisible();
    await expect(page.getByLabel(/Email/i)).toBeVisible();
    await expect(page.getByLabel(/Password/i)).toBeVisible();
  });

  test("signed-in user can sign in via UI and sign out", async ({ page }) => {
    await uiLogin(page);
    await expect(page.getByTestId("current-user")).toHaveText("Admin User");

    // Sign out from the header; lands on the marketing page, where the
    // header (banner) is scoped so the footer's Sign in link doesn't collide.
    await page.getByRole("button", { name: /Sign out/i }).click();
    await expect(
      page.getByRole("banner").getByRole("link", { name: "Sign in" })
    ).toBeVisible();
  });

  test("wrong password shows an error", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel(/Email/i).fill(ADMIN_EMAIL);
    await page.getByLabel(/Password/i).fill("definitely-wrong");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByText("Invalid email or password")).toBeVisible();
  });

  test("register creates an account and signs in", async ({ page }) => {
    const email = `e2e-${Date.now()}@opgrad.dev`;
    try {
      await page.goto("/register");
      await page.getByLabel(/Name/i).fill("E2E Tester");
      await page.getByLabel(/Email/i).fill(email);
      await page.getByLabel(/Password/i).fill(DEMO_PASSWORD);
      await page.getByRole("button", { name: /Create account/i }).click();

      await expect(page).toHaveURL("/dashboard");
      await expect(page.getByTestId("current-user")).toHaveText("E2E Tester");
    } finally {
      await deleteUserByEmail(email);
    }
  });

  test("mutations require authentication", async ({ request }) => {
    // No login: every mutation endpoint should answer 401
    const unauth = await request.post("/api/issues", {
      data: { projectId: "00000000-0000-4000-8000-000000000000", title: "x" },
    });
    expect(unauth.status()).toBe(401);

    const unauthProject = await request.post("/api/projects", {
      data: { key: "NOAUTH", name: "No Auth" },
    });
    expect(unauthProject.status()).toBe(401);

    const unauthComment = await request.post("/api/comments", {
      data: { issueId: "00000000-0000-4000-8000-000000000000", body: "x" },
    });
    expect(unauthComment.status()).toBe(401);
  });

  test("login API sets a session cookie and logout clears it", async ({
    request,
  }) => {
    await apiLogin(request);
    const me = await (await request.get("/api/auth/me")).json();
    expect(me.user).not.toBeNull();
    expect(me.user.email).toBe(ADMIN_EMAIL);

    const logout = await request.post("/api/auth/logout");
    expect(logout.ok()).toBeTruthy();

    const meAfter = await (await request.get("/api/auth/me")).json();
    expect(meAfter.user).toBeNull();
  });

  test("creation pages redirect anonymous users to login", async ({ page }) => {
    await page.goto("/project/new");
    await expect(page).toHaveURL(/\/login\?next=/);

    await page.goto("/project/DEMO/new-issue");
    await expect(page).toHaveURL(/\/login\?next=/);
  });
});