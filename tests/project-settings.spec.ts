import { test, expect, type APIRequestContext } from "@playwright/test";
import { apiLogin, uiLogin } from "./helpers";

async function createProject(request: APIRequestContext, name: string, key: string) {
  const res = await request.post("/api/projects", { data: { key, name } });
  expect(res.ok()).toBeTruthy();
  return res.json() as Promise<{ id: string; key: string }>;
}

test.describe("Project Settings", () => {
  test("groups moved from the project page to the settings page", async ({
    page,
    request,
  }) => {
    await apiLogin(request);
    await uiLogin(page);

    await page.goto("/project/DEMO");
    await expect(page.getByTestId("group-Opgrad Demo Team")).toHaveCount(0);

    await page.goto("/project/DEMO/settings");
    await expect(page.getByTestId("group-Opgrad Demo Team")).toBeVisible();
  });

  test("project page has a Settings link that opens the settings page", async ({
    page,
  }) => {
    await page.goto("/project/DEMO");
    await page.getByRole("link", { name: /Settings/i }).click();
    await expect(page).toHaveURL("/project/DEMO/settings");
    await expect(
      page.getByRole("heading", { name: "Project Settings" })
    ).toBeVisible();
  });

  test("editing project details updates the project", async ({
    page,
    request,
  }) => {
    await apiLogin(request);
    const unique = Date.now();
    const project = await createProject(
      request,
      `Settings Before ${unique}`,
      `S${unique % 100000}`
    );
    try {
      await uiLogin(page);
      await page.goto(`/project/${project.key}/settings`);

      // The auto-created default group shows up here
      await expect(
        page.getByTestId(`group-Settings Before ${unique} Team`)
      ).toBeVisible();

      // Rename and save
      const form = page.getByTestId("project-settings");
      await form.getByLabel("Name").fill(`Settings After ${unique}`);
      await form.getByLabel("Description").fill("Updated via settings page.");
      await form.getByRole("button", { name: "Save Settings" }).click();
      await expect(page.getByTestId("settings-saved")).toBeVisible();

      // The project page reflects the new name and description
      await page.goto(`/project/${project.key}`);
      await expect(
        page.getByRole("heading", { name: `Settings After ${unique}` })
      ).toBeVisible();
      await expect(page.getByText("Updated via settings page.")).toBeVisible();

      // And the group followed the project rename? (group name is independent)
      await page.goto(`/project/${project.key}/settings`);
      await expect(
        page.getByTestId(`group-Settings Before ${unique} Team`)
      ).toBeVisible();
    } finally {
      await request.delete(`/api/projects/${project.id}`);
    }
  });

  test("icon is chosen from a picker instead of free text", async ({
    page,
    request,
  }) => {
    await apiLogin(request);
    const unique = Date.now();
    const project = await createProject(
      request,
      `Icon Picker ${unique}`,
      `I${unique % 100000}`
    );
    try {
      await uiLogin(page);
      await page.goto(`/project/${project.key}/settings`);

      // The free-text icon input is gone — the picker is in its place
      await expect(page.getByTestId("icon-picker")).toBeVisible();
      await expect(page.getByRole("radio", { name: "Rocket" })).toHaveCount(1);

      // Each picker button shows its label in a tooltip on hover
      await page.getByTestId("icon-option-rocket").hover();
      await expect(
        page.getByRole("tooltip", { name: "Rocket" })
      ).toBeVisible();
      await page.getByTestId("icon-option-rocket").click();
      // Selecting another option moves the selection
      const form = page.getByTestId("project-settings");
      await form.getByTestId("icon-option-none").click();
      await form.getByTestId("icon-option-rocket").click();
      await expect(
        form.getByTestId("icon-option-rocket")
      ).toHaveAttribute("aria-checked", "true");
      await form.getByRole("button", { name: "Save Settings" }).click();
      await expect(page.getByTestId("settings-saved")).toBeVisible();

      // The project page and the dashboard card render the chosen glyph
      await page.goto(`/project/${project.key}`);
      await expect(
        page.locator('[data-testid="project-icon"][data-icon="rocket"] svg')
      ).toBeVisible();
      await page.goto("/dashboard");
      await expect(
        page
          .locator('[data-testid="project-icon"][data-icon="rocket"] svg')
          .first()
      ).toBeVisible();

      // Clearing it falls back to the default folder glyph
      await page.goto(`/project/${project.key}/settings`);
      await page.getByTestId("icon-option-none").click();
      await form.getByRole("button", { name: "Save Settings" }).click();
      // Wait for the PUT to land before navigating away
      await expect(page.getByTestId("settings-saved")).toBeVisible();
      await page.goto(`/project/${project.key}`);
      await expect(page.getByTestId("project-icon")).toHaveCount(0);
    } finally {
      await request.delete(`/api/projects/${project.id}`);
    }
  });

  test("anonymous visitors see settings read-only", async ({ page }) => {
    await page.goto("/project/DEMO/settings");
    await expect(page.getByTestId("settings-saved")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Save Settings" })
    ).toHaveCount(0);
    // Groups are still visible, just without the add-member control
    await expect(page.getByTestId("group-Opgrad Demo Team")).toBeVisible();
    await expect(
      page.getByLabel("Add member to Opgrad Demo Team")
    ).toHaveCount(0);
  });
});