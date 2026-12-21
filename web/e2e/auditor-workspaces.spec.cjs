// Auditor regression: dedicated read-only workspaces across School, College and University,
// institution isolation, report downloads, themes and responsive layouts.
const { test, expect } = require("@playwright/test");

const api = (process.env.COMPLIANCE_API_URL || "http://127.0.0.1:8199") + "/api/v1";
const password = "Password@123";
const editions = { school: "school.", college: "college.", university: "" };
const universityLabels = { Compliance: "Governance & Compliance", "Exception Reports": "Risk & Exceptions", Evidence: "Audit Evidence", "Export Reports": "Audit Reports" };
const label = (edition, page) => (edition === "university" && universityLabels[page]) || page;
const stamp = Date.now();
const seeded = {};

async function token(request, email) {
  const response = await request.post(api + "/auth/login", { data: { email, password } });
  expect(response.ok(), await response.text()).toBeTruthy();
  return { Authorization: "Bearer " + (await response.json()).access_token };
}

test.beforeAll(async ({ request }) => {
  for (const [edition, prefix] of Object.entries(editions)) {
    const headers = await token(request, prefix + "admin@gaintacademy.com");
    const title = `Auditor ${edition} control ${stamp}`;
    const control = await request.post(api + "/compliance/controls", { headers, data: { code: `AUD-${edition.slice(0, 3).toUpperCase()}-${stamp}`, title, framework: "Internal", requirement: `Isolation check for ${edition}` } });
    expect(control.status(), await control.text()).toBe(201);
    const finding = `Auditor ${edition} finding ${stamp}`;
    const created = await request.post(api + "/compliance/findings", { headers, data: { control_id: (await control.json()).id, title: finding, description: "Regression exception", likelihood: 5, impact: 4, owner: "Compliance lead", due: "2020-01-01", corrective_action: "Remediate" } });
    expect(created.status(), await created.text()).toBe(201);
    seeded[edition] = { title, finding };
  }
});

async function signIn(page, edition) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/?institution=" + edition);
  await page.getByLabel("Email address").fill(editions[edition] + "auditor@gaintacademy.com");
  await page.locator("#login-password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.locator(".shell")).toHaveClass(new RegExp(edition + "-web"));
}

async function open(page, edition, name) {
  await page.getByRole("navigation", { name: "Role navigation" }).getByRole("button", { name: label(edition, name), exact: true }).click();
}

async function assertReadOnly(page) {
  const main = page.locator("#main-content");
  await expect(main.getByRole("button", { name: /^(Save|Create|Delete|Remove|Seal|Verified|Rejected|Compliant|Noncompliant|In progress|Resolved|Closed)\b/ })).toHaveCount(0);
  await expect(main.locator("form")).toHaveCount(0);
}

async function assertResponsive(page, edition, workspace) {
  const toggle = page.locator(`.${edition}-theme-toggle`);
  for (const dark of [false, true]) {
    if ((await toggle.getAttribute("aria-pressed")) !== String(dark)) await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", String(dark));
    for (const width of [1440, 1024, 768, 390, 360]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(workspace).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    }
  }
  if ((await toggle.getAttribute("aria-pressed")) === "true") await toggle.click();
  await page.setViewportSize({ width: 1440, height: 900 });
}

for (const edition of Object.keys(editions)) {
  test(`${edition} auditor: dedicated read-only workspaces`, async ({ page }) => {
    test.setTimeout(240_000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const others = Object.entries(seeded).filter(([key]) => key !== edition).map(([, value]) => value);
    await signIn(page, edition);

    // Financial Audit is not part of the approved Auditor RBAC menu.
    await expect(page.getByRole("navigation", { name: "Role navigation" }).getByRole("button", { name: /Financial Audit/i })).toHaveCount(0);

    const overview = page.locator(".auditor-assurance");
    await expect(overview).toBeVisible();
    await expect(overview.getByText(seeded[edition].finding, { exact: true })).toBeVisible();
    for (const other of others) await expect(overview.getByText(other.finding, { exact: true })).toHaveCount(0);
    await assertResponsive(page, edition, overview);

    await open(page, edition, "Compliance");
    const compliance = page.locator(".auditor-compliance");
    await expect(compliance.getByRole("heading", { name: "Compliance", exact: true })).toBeVisible();
    await compliance.getByLabel("Search").fill(String(stamp));
    await expect(page.getByRole("row").filter({ hasText: seeded[edition].title })).toBeVisible();
    for (const other of others) await expect(page.getByText(other.title, { exact: true })).toHaveCount(0);
    await expect(page.getByText("Permission policy review", { exact: true })).toBeVisible();
    await assertReadOnly(page);
    await assertResponsive(page, edition, compliance);

    await open(page, edition, "Exception Reports");
    const exceptions = page.locator(".auditor-exceptions");
    const row = page.getByRole("row").filter({ hasText: seeded[edition].finding });
    await expect(row).toBeVisible();
    await expect(row.getByText("Overdue", { exact: true })).toBeVisible();
    await expect(row.getByText("High", { exact: true })).toBeVisible();
    for (const other of others) await expect(page.getByText(other.finding, { exact: true })).toHaveCount(0);
    await assertReadOnly(page);
    await assertResponsive(page, edition, exceptions);

    await open(page, edition, "Evidence");
    const evidence = page.locator(".auditor-evidence");
    await expect(evidence.getByRole("heading", { name: "Evidence register" })).toBeVisible();
    await assertReadOnly(page);
    await assertResponsive(page, edition, evidence);

    await open(page, edition, "Export Reports");
    const reports = page.locator(".auditor-export-reports");
    let download = page.waitForEvent("download");
    await reports.getByRole("button", { name: "Download compliance PDF", exact: true }).click();
    expect((await download).suggestedFilename()).toMatch(/^compliance-report-.*\.pdf$/);
    download = page.waitForEvent("download");
    await reports.getByRole("button", { name: "Export CSV: Exception register", exact: true }).click();
    const csv = await download;
    expect(csv.suggestedFilename()).toMatch(/^exception-register-.*\.csv$/);
    const text = require("fs").readFileSync(await csv.path(), "utf8");
    expect(text).toContain(seeded[edition].finding);
    for (const other of others) expect(text).not.toContain(other.finding);
    await assertReadOnly(page);
    await assertResponsive(page, edition, reports);

    await open(page, edition, "Audit Trail");
    const audit = page.locator(".audit-workspace");
    await expect(audit.getByRole("heading", { name: "Audit Trail", exact: true })).toBeVisible();
    await expect(audit.getByText("Chain integrity", { exact: true })).toBeVisible();
    await assertReadOnly(page);
    await assertResponsive(page, edition, audit);

    expect(errors).toEqual([]);
  });
}

test("auditor API remains read-only and tenant scoped", async ({ request }) => {
  const headers = await token(request, "school.auditor@gaintacademy.com");
  const writes = [
    request.post(api + "/compliance/controls", { headers, data: { code: "X", title: "X", framework: "X", requirement: "X" } }),
    request.post(api + "/compliance/findings", { headers, data: { control_id: 1, title: "X", description: "X", likelihood: 1, impact: 1, owner: "X", due: "2030-01-01", corrective_action: "X" } }),
    request.post(api + "/compliance/integrity/seal", { headers }),
    request.put(api + "/compliance/controls/1", { headers, data: { status: "Compliant" } }),
    request.put(api + "/compliance/findings/1", { headers, data: { status: "In progress", resolution: "X" } }),
    request.put(api + "/compliance/evidence/1", { headers, data: { status: "Verified", review: "X" } }),
  ];
  for (const response of await Promise.all(writes)) expect(response.status(), response.url()).toBe(403);
  const controls = await (await request.get(api + "/compliance/controls", { headers })).json();
  expect(controls.some((c) => c.title === seeded.school.title)).toBe(true);
  expect(controls.some((c) => c.title === seeded.college.title || c.title === seeded.university.title)).toBe(false);
});
