const { test, expect } = require('@playwright/test');

const roles = [
  ['ADMIN', 'Institution Admin'], ['FACULTY', 'Teacher'],
  ['STUDENT', 'Student'], ['PARENT', 'Parent / Guardian'],
  ['ACCOUNTS', 'Accounts'], ['HR', 'HR'],
  ['CAMPUS', 'Campus Admin'], ['AUDITOR', 'Auditor'],
];
const widths = [360, 390, 768, 1024, 1440];

for (const edition of ['school', 'college', 'university']) {
  for (const [key, role] of roles) {
    test(`${edition} / ${role} — dashboard and navigation`, async ({ page }) => {
      test.setTimeout(120000);
      const prefix = `ACADEMY_${edition.toUpperCase()}_${key}_`;
      const email = process.env[prefix + 'EMAIL'] || (key === 'ADMIN' ? process.env[`ACADEMY_${edition.toUpperCase()}_TEST_EMAIL`] : undefined);
      const password = process.env[prefix + 'PASSWORD'] || (key === 'ADMIN' ? process.env[`ACADEMY_${edition.toUpperCase()}_TEST_PASSWORD`] : undefined);
      expect(Boolean(email && password), `Configure ${prefix}EMAIL and PASSWORD`).toBe(true);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto('/');
      await page.getByLabel('Email address').fill(email);
      await page.locator('#login-password').fill(password);
      const navigation = page.waitForResponse(r => new URL(r.url()).pathname === '/api/v1/navigation' && r.ok());
      await page.getByRole('button', { name: 'Sign in', exact: true }).click();
      await navigation;
      const shell = page.locator('.shell');
      await expect(shell).toHaveClass(new RegExp(edition + '-web'));
      const dashboard = page.locator('.premium-role-dashboard');
      await expect(dashboard).toBeVisible();
      await expect(dashboard.locator('header')).toContainText(role);
      const nav = page.getByRole('navigation', { name: 'Role navigation' });
      await expect(nav.getByRole('button', { name: 'Dashboard', exact: true })).toBeVisible();
      const expected = process.env[prefix + 'NAVIGATION_JSON'];
      if (expected) {
        const labels = JSON.parse(expected);
        await expect.poll(async () => (await nav.getByRole('button').allTextContents()).map(x => x.trim()).sort()).toEqual([...labels].sort());
      } else {
        test.info().annotations.push({ type: 'coverage', description: 'Approved live navigation baseline not configured' });
      }
      const toggle = page.locator('.' + edition + '-theme-toggle');
      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        for (const dark of [false, true]) {
          if (await toggle.getAttribute('aria-pressed') !== String(dark)) await toggle.click();
          await expect(toggle).toHaveAttribute('aria-pressed', String(dark));
          await expect(dashboard).toBeVisible();
          await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
        }
      }
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.reload();
      await expect(toggle).toHaveAttribute('aria-pressed', 'true');
      const logout = edition === 'university' ? page.locator('.topbar .text-btn') : page.locator('.' + edition + '-sidebar-footer button');
      await logout.click();
      await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
    });
  }
}
