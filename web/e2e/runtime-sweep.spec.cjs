const { test, expect } = require("@playwright/test");

const roles = ["admin", "teacher", "student", "parent", "accounts", "hr", "campus", "auditor"];
const editions = process.env.ACADEMY_ACCOUNT_PREFIX !== undefined ? [process.env.ACADEMY_ACCOUNT_PREFIX] : ["", "school.", "college."];

for (const accountPrefix of editions) for (const role of roles) {
  test(`${accountPrefix || "university."}${role}: every authorized page renders without a runtime exception`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.stack || error.message));
    page.on("console", (message) => {
      if (message.type() === "error" && !message.text().startsWith("Failed to load resource:")) errors.push(`console: ${message.text()}`);
    });
    page.on("response", (response) => {
      if (response.status() >= 400) errors.push(`http ${response.status()}: ${response.url()}`);
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.getByLabel("Email address").fill(`${accountPrefix}${role}@gaintacademy.com`);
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
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
      expect(overflow, `${name}: document horizontal overflow`).toBe(false);
    }

    expect(errors, errors.join("\n\n")).toEqual([]);
  });
}
