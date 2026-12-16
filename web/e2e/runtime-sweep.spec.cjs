const { test, expect } = require("@playwright/test");

const roles = ["admin", "teacher", "student", "parent", "accounts", "hr", "campus", "auditor"];

for (const role of roles) {
  test(`${role}: every authorized page renders without a runtime exception`, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.stack || error.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.getByLabel("Email address").fill(`${role}@gaintacademy.com`);
    await page.locator("#login-password").fill("Password@123");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();

    const navigation = page.getByRole("navigation", { name: "Role navigation" });
    await expect(navigation).toBeAttached();
    await expect.poll(async () => (await navigation.getByRole("button").count())).toBeGreaterThan(1);
    const pages = (await navigation.getByRole("button").allTextContents()).map((name) => name.trim());

    for (const name of pages) {
      await navigation.getByRole("button", { name, exact: true }).click();
      await expect(page.locator("#main-content")).toHaveAttribute("aria-label", name);
      await page.waitForTimeout(200);
    }

    expect(errors, errors.join("\n\n")).toEqual([]);
  });
}
