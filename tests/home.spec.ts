import { test, expect } from '@playwright/test';
import { uiLogin } from './helpers';

test.describe('Home Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/dashboard');
  });

  test('should display the Opgrad branding', async ({ page }) => {
    await expect(page.locator('h1')).toContainText('Opgrad');
  });

  test('should have a New Project button for admins only', async ({ page }) => {
    const button = page.getByRole('link', { name: /New Project/i });
    // Hidden from anonymous visitors and non-admin users
    await expect(button).toHaveCount(0);

    await uiLogin(page);
    await page.goto('/dashboard');
    await expect(button).toBeVisible();
    await expect(button).toHaveAttribute('href', '/project/new');
  });

  test('should show a Projects section', async ({ page }) => {
    await expect(page.locator('h2', { hasText: 'Projects' })).toBeVisible();
  });

  test('should show a Recent Issues section', async ({ page }) => {
    await expect(page.locator('h2', { hasText: 'Recent Issues' })).toBeVisible();
  });
});
