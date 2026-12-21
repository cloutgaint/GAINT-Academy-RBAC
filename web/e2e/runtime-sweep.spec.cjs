const { test, expect } = require("@playwright/test");

const roles = ["admin", "teacher", "student", "parent", "accounts", "hr", "campus", "auditor"];
const editions = process.env.ACADEMY_ACCOUNT_PREFIX !== undefined ? [process.env.ACADEMY_ACCOUNT_PREFIX] : ["", "school.", "college."];

for (const accountPrefix of editions) for (const role of roles) {
  test(`${accountPrefix || "university."}${role}: every authorized page renders without a runtime exception`, async ({ page }) => {
    test.setTimeout(300_000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.stack || error.message));
    page.on("console", (message) => {
      if (message.type() === "error" && !message.text().startsWith("Failed to load resource:")) errors.push(`console: ${message.text()}`);
    });
    page.on("response", (response) => {
      if (response.status() >= 400) errors.push(`http ${response.status()}: ${response.url()}`);
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/?institution=" + (accountPrefix.replace(".", "") || "university"));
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
      for (const width of [1440, 768, 390]) {
        await page.setViewportSize({ width, height: 900 });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
        expect.soft(overflow, `${name}: document horizontal overflow at ${width}px`).toBe(false);
        if (process.env.ACADEMY_UI_SCREENSHOTS === "1") {
          const file = `${name.replace(/[^a-z0-9]+/gi, "-")}-${width}.png`;
          await page.screenshot({ path: test.info().outputPath(file), animations: "disabled" });
        }
      }
      await page.setViewportSize({ width: 1440, height: 900 });
    }

    expect(errors, errors.join("\n\n")).toEqual([]);
  });
}
