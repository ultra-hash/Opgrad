import { expect, type APIRequestContext, type Page } from "@playwright/test";

export const DEMO_PASSWORD = "password";
export const ADMIN_EMAIL = "admin@opgrad.dev";

/**
 * Sign in through the API so the APIRequestContext's cookie jar
 * holds a valid session for subsequent request.* calls.
 */
export async function apiLogin(
  request: APIRequestContext,
  email: string = ADMIN_EMAIL
): Promise<void> {
  const res = await request.post("/api/auth/login", {
    data: { email, password: DEMO_PASSWORD },
  });
  expect(res.ok(), `API login failed for ${email}`).toBeTruthy();
}

/**
 * Sign in through the login page UI so the browser context (and
 * page.request, which shares its cookies) holds a valid session.
 */
export async function uiLogin(
  page: Page,
  email: string = ADMIN_EMAIL
): Promise<void> {
  await page.goto("/login");
  await page.getByLabel(/Email/i).fill(email);
  await page.getByLabel(/Password/i).fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByTestId("current-user")).toBeVisible();
}

/**
 * Click every "Show more" button until none remain. Task lists render at
 * most LIST_LIMIT rows by default, so specs that assert on a specific
 * row must disclose hidden batches first.
 */
export async function revealAll(page: Page): Promise<void> {
  for (let i = 0; i < 100; i++) {
    const button = page.getByTestId("show-more").first();
    if (!(await button.isVisible())) break;
    await button.click();
  }
}