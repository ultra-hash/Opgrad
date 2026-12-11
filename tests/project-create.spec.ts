import { test, expect, type Browser } from "@playwright/test";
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
    body: JSON.stringify({ name, email, password: "password" }),
  });
  expect(res.ok, "registration failed").toBeTruthy();
}

async function freshContext(browser: Browser) {
  return browser.newContext();
}

test.describe("Project creation permissions", () => {
  test("anonymous and non-admin users cannot create projects", async ({
    browser,
  }) => {
    const email = `pc-member-${Date.now()}@test.dev`;
    await registerExtraUser("Member Person", email);

    const anon = await freshContext(browser);
    try {
      const res = await anon.request.post("/api/projects", {
        data: { key: `AN${Date.now() % 100000}`, name: "Nope" },
      });
      expect(res.status()).toBe(401);
    } finally {
      await anon.close();
    }

    const ctx = await freshContext(browser);
    try {
      await apiLogin(ctx.request, email);
      const res = await ctx.request.post("/api/projects", {
        data: { key: `NO${Date.now() % 100000}`, name: "Nope" },
      });
      expect(res.status()).toBe(403);
      const body = (await res.json()) as { error: string };
      expect(body.error).toMatch(/administrator/i);
    } finally {
      await ctx.close();
      await deleteUserByEmail(email);
    }
  });

  test("the home page only offers New Project to admins", async ({
    page,
    browser,
  }) => {
    // Admin sees the button
    await uiLogin(page);
    await page.goto("/dashboard");
    await expect(
      page.getByRole("link", { name: /New Project/i })
    ).toBeVisible();

    // A regular member does not
    const email = `pc-viewer-${Date.now()}@test.dev`;
    await registerExtraUser("Viewer Person", email);
    const ctx = await freshContext(browser);
    try {
      const memberPage = await ctx.newPage();
      await uiLogin(memberPage, email);
      await memberPage.goto("/dashboard");
      await expect(
        memberPage.getByRole("link", { name: /New Project/i })
      ).toHaveCount(0);
    } finally {
      await ctx.close();
      await deleteUserByEmail(email);
    }
  });

  test("non-admins are redirected away from /project/new", async ({
    browser,
  }) => {
    const email = `pc-redirect-${Date.now()}@test.dev`;
    await registerExtraUser("Redirect Person", email);

    const ctx = await freshContext(browser);
    try {
      const memberPage = await ctx.newPage();
      await uiLogin(memberPage, email);
      await memberPage.goto("/project/new");
      await expect(memberPage).toHaveURL("/dashboard");
    } finally {
      await ctx.close();
      await deleteUserByEmail(email);
    }
  });
});