import {
  test,
  expect,
  type APIRequestContext,
  type Browser,
} from "@playwright/test";
import { Client } from "pg";
import "dotenv/config";
import { apiLogin, uiLogin } from "./helpers";

const SUFFIX = Date.now() % 1000000;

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
  return res.json() as Promise<{ id: string }>;
}

async function createProject(
  request: APIRequestContext,
  name: string,
  key: string
) {
  const res = await request.post("/api/projects", { data: { key, name } });
  expect(res.ok(), "project creation failed").toBeTruthy();
  return res.json() as Promise<{ id: string; key: string; visibility: string }>;
}

async function projectKeys(request: APIRequestContext): Promise<string[]> {
  const projects = (await (await request.get("/api/projects")).json()) as {
    key: string;
  }[];
  return projects.map((p) => p.key);
}

async function freshContext(browser: Browser) {
  return browser.newContext();
}

test.describe("Project visibility", () => {
  test("projects are private by default and hidden from anonymous users", async ({
    browser,
    request,
  }) => {
    await apiLogin(request);
    const name = `Private ${Date.now()}`;
    const key = `PV${SUFFIX}`;
    const project = await createProject(request, name, key);
    expect(project.visibility).toBe("PRIVATE");

    try {
      const anon = await freshContext(browser);
      try {
        const keys = await projectKeys(anon.request);
        expect(keys).not.toContain(key);

        const detail = await anon.request.get(`/api/projects/${project.id}`);
        expect(detail.status()).toBe(404);
      } finally {
        await anon.close();
      }
    } finally {
      await request.delete(`/api/projects/${project.id}`);
    }
  });

  test("projects are hidden from signed-in non-members", async ({
    browser,
    request,
  }) => {
    await apiLogin(request);
    const email = `pv-outsider-${Date.now()}@test.dev`;
    const extra = await registerExtraUser("Outsider Person", email);
    const key = `PO${SUFFIX}`;
    const project = await createProject(request, `Outsider ${Date.now()}`, key);

    try {
      const ctx = await freshContext(browser);
      try {
        await apiLogin(ctx.request, email);
        const keys = await projectKeys(ctx.request);
        expect(keys).not.toContain(key);
      } finally {
        await ctx.close();
      }
      expect(extra.id).toBeTruthy();
    } finally {
      await request.delete(`/api/projects/${project.id}`);
      await deleteUserByEmail(email);
    }
  });

  test("default-group members can see the project on the API and the page", async ({
    browser,
    request,
  }) => {
    await apiLogin(request);
    const email = `pv-member-${Date.now()}@test.dev`;
    const extra = await registerExtraUser("Member Person", email);
    const name = `Member ${Date.now()}`;
    const key = `PM${SUFFIX}`;
    const project = await createProject(request, name, key);

    try {
      // Add the member to the project's default group
      const groups = (await (
        await request.get(`/api/groups?projectId=${project.id}`)
      ).json()) as { id: string }[];
      expect(groups).toHaveLength(1);
      const add = await request.post(`/api/groups/${groups[0].id}/members`, {
        data: { userId: extra.id },
      });
      expect(add.ok(), "group membership failed").toBeTruthy();

      const ctx = await freshContext(browser);
      try {
        // UI login first: apiLogin would already sign the context in and
        // /login would redirect straight home. page.request shares the
        // page's cookie jar, so the API check below rides the same session.
        const memberPage = await ctx.newPage();
        await uiLogin(memberPage, email);
        const keys = await projectKeys(memberPage.request);
        expect(keys).toContain(key);

        await memberPage.goto(`/project/${key}`);
        await expect(
          memberPage.getByRole("heading", { name, exact: true })
        ).toBeVisible();
        await expect(
          memberPage.getByTestId("visibility-badge")
        ).toContainText("Private");
      } finally {
        await ctx.close();
      }
    } finally {
      await request.delete(`/api/projects/${project.id}`);
      await deleteUserByEmail(email);
    }
  });

  test("issues of private projects are hidden and writes are blocked for non-members", async ({
    browser,
    request,
  }) => {
    await apiLogin(request);
    const email = `pv-writer-${Date.now()}@test.dev`;
    await registerExtraUser("Writer Person", email);
    const key = `PW${SUFFIX}`;
    const project = await createProject(request, `Writer ${Date.now()}`, key);

    try {
      // Admin (a site admin bypasses privacy) creates an issue
      const res = await request.post("/api/issues", {
        data: { projectId: project.id, title: `Secret ${Date.now()}` },
      });
      expect(res.ok(), "issue creation failed").toBeTruthy();
      const issue = (await res.json()) as { displayId: string; id: string };

      const anon = await freshContext(browser);
      try {
        const detail = await anon.request.get(`/api/issues/${issue.displayId}`);
        expect(detail.status()).toBe(404);

        const list = (await (
          await anon.request.get(`/api/issues?projectId=${project.id}`)
        ).json()) as unknown[];
        expect(list).toHaveLength(0);

        const comment = await anon.request.post("/api/comments", {
          data: { issueId: issue.id, body: "peeking" },
        });
        expect(comment.status()).toBe(401);
      } finally {
        await anon.close();
      }

      // A signed-in non-member is authenticated but still blocked (403)
      const ctx = await freshContext(browser);
      try {
        await apiLogin(ctx.request, email);
        const created = await ctx.request.post("/api/issues", {
          data: { projectId: project.id, title: "sneaky" },
        });
        expect(created.status()).toBe(403);

        const commented = await ctx.request.post("/api/comments", {
          data: { issueId: issue.id, body: "sneaky" },
        });
        expect(commented.status()).toBe(403);
      } finally {
        await ctx.close();
      }
    } finally {
      await request.delete(`/api/projects/${project.id}`);
      await deleteUserByEmail(email);
    }
  });

  test("the visibility toggle makes a project public and private again", async ({
    page,
    browser,
    request,
  }) => {
    await uiLogin(page);
    await apiLogin(request);
    const name = `Toggle ${Date.now()}`;
    const key = `PT${SUFFIX}`;
    const project = await createProject(request, name, key);

    try {
      // Flip to public through the settings UI
      await page.goto(`/project/${key}/settings`);
      await page.getByTestId("visibility-public").click();
      await page.getByRole("button", { name: "Save Settings" }).click();
      await expect(page.getByTestId("settings-saved")).toBeVisible();

      const anon = await freshContext(browser);
      try {
        const keys = await projectKeys(anon.request);
        expect(keys).toContain(key);

        const anonPage = await anon.newPage();
        const res = await anonPage.goto(`/project/${key}`);
        expect(res?.status()).toBe(200);
        await expect(
          anonPage.getByRole("heading", { name, exact: true })
        ).toBeVisible();
        await expect(
          anonPage.getByTestId("visibility-badge")
        ).toContainText("Public");
      } finally {
        await anon.close();
      }

      // Flip back to private: the project disappears for anonymous users
      await page.goto(`/project/${key}/settings`);
      await page.getByTestId("visibility-private").click();
      await page.getByRole("button", { name: "Save Settings" }).click();
      await expect(page.getByTestId("settings-saved")).toBeVisible();

      const anon2 = await freshContext(browser);
      try {
        const keys = await projectKeys(anon2.request);
        expect(keys).not.toContain(key);

        const anon2Page = await anon2.newPage();
        const res = await anon2Page.goto(`/project/${key}`);
        expect(res?.status()).toBe(404);
      } finally {
        await anon2.close();
      }
    } finally {
      await request.delete(`/api/projects/${project.id}`);
    }
  });

  test("the organization level is offered in settings and shows on the page", async ({
    page,
    browser,
    request,
  }) => {
    await uiLogin(page);
    await apiLogin(request);
    const name = `Org ${Date.now()}`;
    const key = `PG${SUFFIX}`;
    const project = await createProject(request, name, key);

    try {
      await page.goto(`/project/${key}/settings`);
      await page.getByTestId("visibility-organization").click();
      await page.getByRole("button", { name: "Save Settings" }).click();
      await expect(page.getByTestId("settings-saved")).toBeVisible();

      const saved = (await (
        await request.get(`/api/projects/${project.id}`)
      ).json()) as { visibility: string };
      expect(saved.visibility).toBe("ORGANIZATION");

      await page.goto(`/project/${key}`);
      await expect(page.getByTestId("visibility-badge")).toContainText(
        "Organization"
      );

      // Anonymous visitors still cannot see it
      const anon = await freshContext(browser);
      try {
        const keys = await projectKeys(anon.request);
        expect(keys).not.toContain(key);
      } finally {
        await anon.close();
      }
    } finally {
      await request.delete(`/api/projects/${project.id}`);
    }
  });

  test("public and organization projects are read-only for non-members", async ({
    browser,
    request,
  }) => {
    await apiLogin(request);
    const email = `pv-readonly-${Date.now()}@test.dev`;
    await registerExtraUser("Reader Person", email);
    const key = `PR${SUFFIX}`;
    const project = await createProject(request, `Readonly ${Date.now()}`, key);

    try {
      const res = await request.post("/api/issues", {
        data: { projectId: project.id, title: `Seed ${Date.now()}` },
      });
      expect(res.ok(), "issue creation failed").toBeTruthy();
      const issue = (await res.json()) as { id: string; displayId: string };

      // Open the project to everyone
      const flipped = await request.put(`/api/projects/${project.id}`, {
        data: { visibility: "PUBLIC" },
      });
      expect(flipped.ok(), "visibility update failed").toBeTruthy();

      const ctx = await freshContext(browser);
      try {
        await apiLogin(ctx.request, email);

        // Reads work: the project and its issues are visible
        const keys = await projectKeys(ctx.request);
        expect(keys).toContain(key);
        const detail = await ctx.request.get(`/api/issues/${issue.displayId}`);
        expect(detail.status()).toBe(200);

        // Writes are blocked: viewers are read-only
        const created = await ctx.request.post("/api/issues", {
          data: { projectId: project.id, title: "sneaky" },
        });
        expect(created.status()).toBe(403);
        const commented = await ctx.request.post("/api/comments", {
          data: { issueId: issue.id, body: "sneaky" },
        });
        expect(commented.status()).toBe(403);
        const sprint = await ctx.request.post("/api/sprints", {
          data: { projectId: project.id, name: "sneaky" },
        });
        expect(sprint.status()).toBe(403);

        // Anonymous visitors can read public projects too
        const anon = await freshContext(browser);
        try {
          const anonDetail = await anon.request.get(
            `/api/issues/${issue.displayId}`
          );
          expect(anonDetail.status()).toBe(200);
          const anonWrite = await anon.request.post("/api/comments", {
            data: { issueId: issue.id, body: "peeking" },
          });
          expect(anonWrite.status()).toBe(401);
        } finally {
          await anon.close();
        }
      } finally {
        await ctx.close();
      }
    } finally {
      await request.delete(`/api/projects/${project.id}`);
      await deleteUserByEmail(email);
    }
  });

  test("members can modify public projects", async ({ browser, request }) => {
    await apiLogin(request);
    const email = `pv-pubmember-${Date.now()}@test.dev`;
    const extra = await registerExtraUser("Public Member", email);
    const key = `PM2${SUFFIX}`;
    const project = await createProject(request, `PubMember ${Date.now()}`, key);

    try {
      const groups = (await (
        await request.get(`/api/groups?projectId=${project.id}`)
      ).json()) as { id: string }[];
      const add = await request.post(`/api/groups/${groups[0].id}/members`, {
        data: { userId: extra.id },
      });
      expect(add.ok(), "group membership failed").toBeTruthy();

      await request.put(`/api/projects/${project.id}`, {
        data: { visibility: "PUBLIC" },
      });

      const ctx = await freshContext(browser);
      try {
        await apiLogin(ctx.request, email);
        const created = await ctx.request.post("/api/issues", {
          data: { projectId: project.id, title: "member write" },
        });
        expect(created.status(), "member write failed").toBe(201);
        const commented = await ctx.request.post("/api/comments", {
          data: { issueId: ((await created.json()) as { id: string }).id, body: "hi" },
        });
        expect(commented.status()).toBe(201);
      } finally {
        await ctx.close();
      }
    } finally {
      await request.delete(`/api/projects/${project.id}`);
      await deleteUserByEmail(email);
    }
  });
});