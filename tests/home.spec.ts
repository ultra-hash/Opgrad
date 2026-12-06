import { test, expect } from '@playwright/test';

test.describe('Home Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should display the OpenJira branding', async ({ page }) => {
    await expect(page.locator('h1')).toContainText('OpenJira');
  });

  test('should have a New Project button', async ({ page }) => {
    const button = page.getByRole('link', { name: /New Project/i });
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
