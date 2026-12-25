import { test, expect } from '@playwright/test';

test.describe('Match Centre & Login UI', () => {
  test('renders login page with compact CAPTCHA without case-sensitive text', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByText('Security check')).toBeVisible();
    await expect(page.getByText('Case-sensitive')).toHaveCount(0);
    await expect(page.getByLabel('CAPTCHA verification image')).toBeVisible();
  });

  test('hides Ask AI floating button when logged out', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: /Ask AI/i })).toHaveCount(0);
  });

  test('renders responsively on 360px mobile viewport without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/login');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflow).toBe(false);
  });
});
