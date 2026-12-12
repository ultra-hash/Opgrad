import { test, expect } from "@playwright/test";
import { Client } from "pg";
import "dotenv/config";
import { uiLogin } from "./helpers";

const BASE = "http://localhost:3000";

async function deleteUserByEmail(email: string) {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query('DELETE FROM "User" WHERE email = $1', [email]);
  } finally {
    await client.end();
  }
}

async function registerThrowaway(): Promise<{ id: string; email: string }> {
  const email = `account-${Date.now()}-${Math.floor(Math.random() * 100000)}@test.dev`;
  const res = await fetch(`${BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Throwaway Person", email, password: "password" }),
  });
  expect(res.ok, "registration failed").toBeTruthy();
  const user = (await res.json()) as { id: string };
  return { id: user.id, email };
}

test.describe("Account page", () => {
  test("anonymous visitors are redirected to the login page", async ({ page }) => {
    await page.goto("/account");
    await expect(page).toHaveURL(/\/login\?next=\/account/);
    await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  });

  test("shows account details and updates the profile", async ({ page }) => {
    const user = await registerThrowaway();
    try {
      await uiLogin(page, user.email);
      await page.goto("/account");

      await expect(page.getByRole("heading", { name: "Account" })).toBeVisible();
      await expect(page.getByTestId("account-email")).toHaveText(user.email);
      await expect(page.getByTestId("account-role")).toContainText("Member");
      await expect(page.getByText(/Member since/)).toBeVisible();

      // Update the name
      const name = `Renamed ${Date.now()}`;
      await page.getByLabel("Name", { exact: true }).fill(name);
      await page.getByRole("button", { name: "Save Profile" }).click();
      await expect(page.getByTestId("profile-saved")).toBeVisible();
      // The header picks up the new name after the router refresh
      await expect(page.getByTestId("current-user")).toContainText(name);

      // Update the email
      const newEmail = `renamed-${Date.now()}@test.dev`;
      await page.getByLabel("Email", { exact: true }).fill(newEmail);
      await page.getByRole("button", { name: "Save Profile" }).click();
      await expect(page.getByTestId("profile-saved")).toBeVisible();
      await expect(page.getByTestId("account-email")).toHaveText(newEmail);

      await deleteUserByEmail(newEmail);
    } finally {
      await deleteUserByEmail(user.email);
    }
  });

  test("rejects an email that already belongs to another account", async ({ page }) => {
    const first = await registerThrowaway();
    const second = await registerThrowaway();
    try {
      await uiLogin(page, second.email);
      await page.goto("/account");
      await page.getByLabel("Email", { exact: true }).fill(first.email);
      await page.getByRole("button", { name: "Save Profile" }).click();
      await expect(page.getByTestId("form-error")).toContainText(
        "An account with this email already exists"
      );
    } finally {
      await deleteUserByEmail(first.email);
      await deleteUserByEmail(second.email);
    }
  });

  test("changes the password after verifying the current one", async ({
    page,
    request,
  }) => {
    const user = await registerThrowaway();
    try {
      await uiLogin(page, user.email);
      await page.goto("/account");

      // Mismatched confirmation is caught client-side
      await page.getByLabel("Current password", { exact: true }).fill("password");
      await page.getByLabel("New password", { exact: true }).fill("newpassword123");
      await page.getByLabel("Confirm new password", { exact: true }).fill("mismatch");
      await page.getByRole("button", { name: "Change Password" }).click();
      await expect(page.getByText("Passwords do not match")).toBeVisible();

      // Wrong current password is rejected by the API
      await page.getByLabel("Confirm new password", { exact: true }).fill("newpassword123");
      await page.getByLabel("Current password", { exact: true }).fill("wrongpassword");
      await page.getByRole("button", { name: "Change Password" }).click();
      await expect(page.getByTestId("form-error")).toContainText(
        "Current password is incorrect"
      );

      // Correct current password changes it
      await page.getByLabel("Current password", { exact: true }).fill("password");
      await page.getByRole("button", { name: "Change Password" }).click();
      await expect(page.getByTestId("password-saved")).toBeVisible();

      // The new password authenticates
      const login = await request.post("/api/auth/login", {
        data: { email: user.email, password: "newpassword123" },
      });
      expect(login.ok(), "login with the new password").toBeTruthy();

      // Revert to the original password so cleanup stays simple
      const res = await request.put("/api/account/password", {
        data: { currentPassword: "newpassword123", newPassword: "password" },
      });
      expect(res.status(), "revert to the original password").toBe(200);
    } finally {
      await deleteUserByEmail(user.email);
    }
  });
});