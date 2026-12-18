const { test, expect } = require('@playwright/test');

const roles = [
  ['ADMIN', 'Institution Admin'], ['FACULTY', 'Teacher'],
  ['STUDENT', 'Student'], ['PARENT', 'Parent / Guardian'],
  ['ACCOUNTS', 'Accounts'], ['HR', 'HR'],
  ['CAMPUS', 'Campus Admin'], ['AUDITOR', 'Auditor'],
];
const widths = [320, 360, 390, 768, 844, 1024, 1440, 1920];
const commonHidden = [
  'Notifications', 'Identity & Documents', 'K-Links', 'Webinars',
  'Campus Tube', 'Photo Gallery', 'Feedback Surveys', 'Extra Curricular',
  'Discussion Forum', 'Question Banks', 'Campus News', 'E-Circulars',
];
function hiddenPages(edition, key) {
  const schoolOrCollege = edition !== 'university';
  const extras = {
    ADMIN: ['Payroll', 'Mailing Groups', 'Birthday Greetings', ...(!schoolOrCollege ? ['Timetable'] : [])],
    FACULTY: ['Mailing Groups', 'Birthday Greetings', ...(schoolOrCollege ? ['Learning Materials', 'Parent-Teacher Meetings'] : [])],
    STUDENT: schoolOrCollege ? ['Learning Materials', 'Online Exams'] : [],
    PARENT: schoolOrCollege ? ['Parent-Teacher Meetings'] : [],
    HR: ['Payroll'],
    CAMPUS: ['Hostel', 'Health', 'Online Exams', 'Learning Materials'],
  };
  return new Set([...commonHidden, ...(extras[key] || [])]);
}
// University uses presentation labels rather than raw API module names.
const universityLabels = {
  ADMIN: {'Staff':'Faculty & Staff','Admissions':'Admissions & Enrollment','Academics':'Schools, Programs & Curriculum','Exams & Results':'Assessment & Academic Records','Communication':'University Communication','Learning / LMS':'Digital Learning','Events':'Research & Events','Grievance':'Student Support','Fees & Payments':'Student Finance','Transport':'Campus Services','Hostel':'Residence / Hostel','Inventory & Assets':'University Assets','Health':'Health & Wellness','Reports':'Institutional Reports','Users & Roles':'Identity & Roles'},
  FACULTY: {'My Classes':'My Courses','My Students':'Advisees','Timetable':'Courses','Homework':'Coursework','Assignments':'Assessments','Exams':'Examinations','Results':'Academic Records','Teacher Notes':'Faculty Notes','Communication':'University Communication','Events':'Research & Events'},
  STUDENT: {'My Profile':'My Program','Homework':'Coursework','Assignments':'Assessments','Exams':'Examinations','Results':'Academic Records','Fees':'Student Finance','Transport':'Campus Services','Events':'Research & Events','Grievance':'Student Support','My Safety':'Campus Safety'},
  PARENT: {'My Children':'Student Overview','Homework':'Coursework','Results':'Academic Records','Fees':'Student Finance','Transport':'Campus Services','Live Location':'Campus Services / Location','Events':'Research & Events','Grievance':'Student Support'},
  ACCOUNTS: {'Fees':'Student Finance','Payments':'Student Payments','Receipts':'Receipts & Statements','Concessions':'Scholarships & Financial Aid','Reconciliation':'Finance Reconciliation','Finance Reports':'Financial Analytics'},
  HR: {'Staff':'Faculty & Staff Directory','Documents':'Faculty & Staff Records','Recruitment':'Talent Acquisition','Performance':'Faculty & Staff Performance','HR Reports':'Workforce Analytics'},
  CAMPUS: {'Staff':'Faculty & Staff','Campus Attendance':'Campus Presence','Transport':'Campus Services','Live Safety Map':'Campus Safety Operations','Assets':'Facilities & Assets','Events':'Research & Events','Grievance':'Student Support','Reports':'Institutional Reports'},
  AUDITOR: {'Compliance':'Governance & Compliance','Exception Reports':'Risk & Exceptions','Evidence':'Audit Evidence','Export Reports':'Audit Reports'},
};


for (const edition of ['school', 'college', 'university']) {
  for (const [key, role] of roles) {
    test(`${edition} / ${role} — dashboard and navigation`, async ({ page }) => {
      test.setTimeout(120000);
      const prefix = `ACADEMY_${edition.toUpperCase()}_${key}_`;
      const email = process.env[prefix + 'EMAIL'] || (key === 'ADMIN' ? process.env[`ACADEMY_${edition.toUpperCase()}_TEST_EMAIL`] : undefined);
      const password = process.env[prefix + 'PASSWORD'] || (key === 'ADMIN' ? process.env[`ACADEMY_${edition.toUpperCase()}_TEST_PASSWORD`] : undefined);
      expect(Boolean(email && password), `Configure ${prefix}EMAIL and PASSWORD`).toBe(true);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto('/?institution='+edition);
      await page.getByLabel('Email address').fill(email);
      await page.locator('#login-password').fill(password);
      const navigation = page.waitForResponse(r => new URL(r.url()).pathname === '/api/v1/navigation' && r.ok());
      await page.getByRole('button', { name: 'Sign in', exact: true }).click();
      const navigationData = await (await navigation).json();
      expect(Array.isArray(navigationData.items)).toBe(true);
      const shell = page.locator('.shell');
      await expect(shell).toHaveClass(new RegExp(edition + '-web'));
      const dashboard = page.locator('.premium-role-dashboard');
      await expect(dashboard).toBeVisible();
      await expect(dashboard.locator('header')).toContainText(role);
      const nav = page.getByRole('navigation', { name: 'Role navigation' });
      await expect(nav.getByRole('button', { name: 'Dashboard', exact: true })).toBeVisible();
      const hidden = hiddenPages(edition, key);
      const label = item => edition === 'university' ? (universityLabels[key]?.[item] || item) : item;
      const permitted = navigationData.items.filter(item => !hidden.has(item)).map(label);
      expect(permitted).toContain('Dashboard');
      await expect.poll(async () => (await nav.getByRole('button').allTextContents()).map(x => x.trim()).sort()).toEqual([...permitted].sort());
      for (const item of hidden) {
        if (!permitted.includes(label(item))) await expect(nav.getByRole('button', { name: label(item), exact: true })).toHaveCount(0);
      }
      const expected = process.env[prefix + 'NAVIGATION_JSON'];
      if (expected) {
        const labels = JSON.parse(expected);
        await expect.poll(async () => (await nav.getByRole('button').allTextContents()).map(x => x.trim()).sort()).toEqual([...labels].sort());
      } else {
        test.info().annotations.push({ type: 'coverage', description: 'Approved live navigation baseline not configured' });
      }
      const toggle = page.locator('.' + edition + '-theme-toggle');
      for (const width of widths) {
        await page.setViewportSize({ width, height: width === 844 ? 390 : width <= 390 ? 740 : 900 });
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
      if (edition === 'university') {
        const profile = page.locator('.topbar .college-profile-menu');
        await profile.locator('summary').click({ timeout: 10000 });
        const logout = profile.getByRole('button', { name: /log\s*out/i });
        await expect(logout).toBeVisible();
        await logout.click({ timeout: 10000 });
      } else {
        const logout = page.locator('.' + edition + '-sidebar-footer button');
        await expect(logout).toBeVisible();
        await logout.click({ timeout: 10000 });
      }
      await expect(page.getByRole('button', { name: 'Sign in', exact: true }).or(page.getByRole('heading', { name: 'Welcome to GAINT Academy' }))).toBeVisible();
    });
  }
}
