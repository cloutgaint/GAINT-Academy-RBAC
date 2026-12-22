// Regression for backend capabilities that previously had no web UI:
// self-service and admin MFA, document policy, live invoice balance,
// geofence crossings, and role dashboards wired only to routes the backend serves.
const { test, expect } = require("@playwright/test");

const apiRoot = (process.env.COMPLIANCE_API_URL || "http://127.0.0.1:8199") + "/api/v1";
const password = "Password@123";
const editions = { school: "school.", college: "college.", university: "" };

async function signIn(page, edition, account) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/?institution=" + edition);
  await page.getByLabel("Email address").fill(editions[edition] + account + "@gaintacademy.com");
  await page.locator("#login-password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

async function signedIn(page, edition) {
  await expect(page.locator(".shell")).toHaveClass(new RegExp(edition + "-web"));
}

async function openProfileItem(page, name) {
  await page.locator("header details summary").first().click();
  await page.locator("header details").first().getByRole("button", { name, exact: true }).click();
}

async function open(page, name) {
  await page.getByRole("navigation", { name: "Role navigation" }).getByRole("button", { name, exact: true }).click();
}

function trackMissingRoutes(page) {
  const missing = [];
  page.on("response", (response) => {
    const url = new URL(response.url());
    if (url.pathname.startsWith("/api/v1/") && response.status() === 404 && response.request().method() === "GET") missing.push(url.pathname);
  });
  return missing;
}

test("self-service MFA: enrol, sign in with the emailed code, then turn off", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page, "school", "student");
  await signedIn(page, "school");
  await openProfileItem(page, "Sign-in security");
  const security = page.locator(".account-security");
  await expect(security.getByRole("heading", { name: "Sign-in security" })).toBeVisible();

  const started = page.waitForResponse((r) => r.url().endsWith("/auth/mfa/enroll/start"));
  await security.getByRole("button", { name: "Send verification code" }).click();
  const { debug_code: enrolCode } = await (await started).json();
  expect(enrolCode).toMatch(/^\d{6}$/);
  await security.getByLabel("Verification code").fill(enrolCode);
  await security.getByRole("button", { name: "Turn on", exact: true }).click();
  await expect(security.getByRole("status")).toContainText("Two-step verification is on");

  // The next sign-in now requires the emailed code.
  await page.locator("header details summary").first().click();
  await page.locator("header details").first().getByRole("button", { name: /logout/i }).click();
  const login = page.waitForResponse((r) => r.url().endsWith("/auth/login"));
  await signIn(page, "school", "student");
  const body = await (await login).json();
  expect(body.mfa_required).toBe(true);
  await page.locator("#mfa-code").fill(body.debug_code);
  await page.locator("#mfa-code").press("Enter");
  await signedIn(page, "school");

  page.once("dialog", (dialog) => dialog.accept());
  await openProfileItem(page, "Sign-in security");
  await security.getByLabel("Current password").fill(password);
  const disabled = page.waitForResponse((r) => r.url().endsWith("/auth/mfa") && r.request().method() === "DELETE");
  await security.getByRole("button", { name: "Turn off", exact: true }).click();
  expect((await disabled).status()).toBe(200);
  await expect(security.getByRole("status")).toContainText("Two-step verification is off");

  const check = await page.request.post(apiRoot + "/auth/login", { data: { email: "school.student@gaintacademy.com", password } });
  expect((await check.json()).mfa_required).toBeFalsy();
});

test("admin MFA control and document policy", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page, "college", "admin");
  await signedIn(page, "college");

  await open(page, "Users & Roles");
  const mfaSection = page.locator("form", { has: page.getByRole("button", { name: "Require two-step verification" }) });
  await mfaSection.getByLabel("Account").selectOption({ label: await mfaSection.locator("option", { hasText: "college.teacher@gaintacademy.com" }).innerText() });
  for (const [button, enabled] of [["Require two-step verification", true], ["Turn off two-step verification", false]]) {
    await mfaSection.getByRole("button", { name: button }).click();
    const patched = page.waitForResponse((r) => /\/admin\/accounts\/\d+\/mfa$/.test(r.url()));
    await page.locator("dialog[open]").getByRole("button", { name: enabled ? "Require" : "Turn off" }).click();
    const response = await patched;
    expect(response.status()).toBe(200);
    expect((await response.json()).enabled).toBe(enabled);
  }

  // Web editions hide Identity & Documents, so the policy lives in Institution Settings.
  await open(page, "Institution Settings");
  const policy = page.locator("section", { has: page.getByRole("heading", { name: "Document policy" }) });
  const reminder = policy.getByLabel("Expiry reminder window (days)");
  await expect(reminder).not.toHaveValue("");
  const original = await reminder.inputValue();
  const next = original === "45" ? "44" : "45";
  await reminder.fill(next);
  const saved = page.waitForResponse((r) => r.url().endsWith("/identity-documents/policy") && r.request().method() === "PUT");
  await policy.getByRole("button", { name: "Save policy" }).click();
  const response = await saved;
  expect(response.status()).toBe(200);
  expect((await response.json()).reminder_days).toBe(Number(next));
  await expect(policy.getByRole("status")).toContainText("Document policy saved");
  await page.reload();
  await signedIn(page, "college");
  await open(page, "Institution Settings");
  await expect(reminder).toHaveValue(next);
  await reminder.fill(original);
  await policy.getByRole("button", { name: "Save policy" }).click();
  await expect(policy.getByRole("status")).toContainText("Document policy saved");
});

test("accounts: selected invoice loads its live balance", async ({ page }) => {
  const login = await page.request.post(apiRoot + "/auth/login", { data: { email: "school.accounts@gaintacademy.com", password } });
  const headers = { Authorization: "Bearer " + (await login.json()).access_token };
  const students = await (await page.request.get(apiRoot + "/finance/students", { headers })).json();
  const student = students[0];
  const title = `Gap regression invoice ${Date.now()}`;
  const created = await page.request.post(apiRoot + "/finance/invoices", { headers, data: { student_id: student.id, title, amount_paise: 125000, due_date: "2030-01-31" } });
  expect(created.status(), await created.text()).toBe(201);
  await signIn(page, "school", "accounts");
  await signedIn(page, "school");
  await open(page, "Fees");
  const picker = page.getByLabel("Invoice balance");
  await expect.poll(() => picker.locator("option").count()).toBeGreaterThan(1);
  const value = await picker.locator("option", { hasText: title }).getAttribute("value");
  const balance = page.waitForResponse((r) => r.url().endsWith(`/finance/invoices/${value}/balance`));
  await picker.selectOption(value);
  expect((await balance).status()).toBe(200);
  await expect(page.getByText(/Outstanding: ₹1,250\.00/)).toBeVisible();
});

test("transport admin sees geofence crossings for the selected vehicle", async ({ page }) => {
  const login = await page.request.post(apiRoot + "/auth/login", { data: { email: "school.admin@gaintacademy.com", password } });
  const headers = { Authorization: "Bearer " + (await login.json()).access_token };
  const registration = `GAP-${Date.now()}`;
  const created = await page.request.post(apiRoot + "/transport/vehicles", { headers, data: { registration, driver: "Regression driver", capacity: 20, route: "Regression route" } });
  expect(created.status(), await created.text()).toBe(201);
  await signIn(page, "school", "admin");
  await signedIn(page, "school");
  await open(page, "Transport");
  const vehicle = page.getByRole("combobox", { name: "Vehicle", exact: true }).last();
  await expect(vehicle.locator("option", { hasText: registration })).toHaveCount(1);
  const crossings = page.waitForResponse((r) => /\/transport\/vehicles\/\d+\/crossings$/.test(r.url()));
  await vehicle.selectOption({ label: await vehicle.locator("option", { hasText: registration }).innerText() });
  expect((await crossings).status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Geofence crossings" })).toBeVisible();
  await expect(page.getByText("No geofence crossings recorded for this vehicle")).toBeVisible();
});

for (const edition of Object.keys(editions)) {
  test(`${edition} role dashboards call only existing routes and keep live cards`, async ({ browser, baseURL }) => {
    test.setTimeout(180_000);
    for (const account of ["student", "parent", "teacher", "admin", "campus", "accounts"]) {
      const context = await browser.newContext({ baseURL });
      const page = await context.newPage();
      const missing = trackMissingRoutes(page);
      await signIn(page, edition, account);
      await signedIn(page, edition);
      const cards = page.locator("#main-content article");
      await expect.poll(() => cards.count(), { message: `${edition} ${account} cards` }).toBeGreaterThan(0);
      await page.waitForLoadState("networkidle");
      expect(missing, `${edition} ${account} 404s`).toEqual([]);
      if (account === "admin") {
        const login = await page.request.post(apiRoot + "/auth/login", { data: { email: editions[edition] + "admin@gaintacademy.com", password } });
        const headers = { Authorization: "Bearer " + (await login.json()).access_token };
        const people = await (await page.request.get(apiRoot + "/users", { headers })).json();
        const students = people.filter((row) => row.role === "Student").length;
        await expect(cards.filter({ hasText: /Students/ }).first()).toContainText(String(students));
      }
      await context.close();
    }
  });
}
