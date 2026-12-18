import { randomBytes } from "node:crypto";
import path from "node:path";
import { defineConfig } from "@playwright/test";
import { evidenceDir, prepare, tempDir } from "./e2e/test-environment.js";

if (!process.argv.includes("--list")) prepare();

const apiUrl = "http://127.0.0.1:8199";
const webUrl = "http://127.0.0.1:5179";
const python = process.env.PYTHON || path.resolve("..", ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
const demoPassword = "Password@123";
const collegeTest = {
  ACADEMY_COLLEGE_TEST_EMAIL: "college.admin@gaintacademy.com",
  ACADEMY_COLLEGE_TEST_PASSWORD: demoPassword,
  ACADEMY_COLLEGE_STUDENT_EMAIL: "college.student@gaintacademy.com",
  ACADEMY_COLLEGE_STUDENT_PASSWORD: demoPassword,
  ACADEMY_COLLEGE_FACULTY_EMAIL: "college.teacher@gaintacademy.com",
  ACADEMY_COLLEGE_FACULTY_PASSWORD: demoPassword,
  ACADEMY_COLLEGE_PARENT_EMAIL: "college.parent@gaintacademy.com",
  ACADEMY_COLLEGE_PARENT_PASSWORD: demoPassword,
  ACADEMY_COLLEGE_ADMIN_EMAIL: "college.admin@gaintacademy.com",
  ACADEMY_COLLEGE_ADMIN_PASSWORD: demoPassword,
  ACADEMY_COLLEGE_ACCOUNTS_EMAIL: "college.accounts@gaintacademy.com",
  ACADEMY_COLLEGE_ACCOUNTS_PASSWORD: demoPassword,
  ACADEMY_COLLEGE_HR_EMAIL: "college.hr@gaintacademy.com",
  ACADEMY_COLLEGE_HR_PASSWORD: demoPassword,
  ACADEMY_COLLEGE_CAMPUS_EMAIL: "college.campus@gaintacademy.com",
  ACADEMY_COLLEGE_CAMPUS_PASSWORD: demoPassword,
  ACADEMY_COLLEGE_AUDITOR_EMAIL: "college.auditor@gaintacademy.com",
  ACADEMY_COLLEGE_AUDITOR_PASSWORD: demoPassword,
  ACADEMY_COLLEGE_ALLOWED_MODULE: "Students",
  ACADEMY_COLLEGE_DENIED_MODULE: "My Children",
  ACADEMY_COLLEGE_RECORD_TEST_MODULE: "Students",
  ACADEMY_COLLEGE_ATTENDANCE_MODULE: "Attendance",
  ACADEMY_COLLEGE_TIMETABLE_MODULE: "Timetable",
  ACADEMY_COLLEGE_ASSIGNMENTS_MODULE: "Assignments",
  ACADEMY_COLLEGE_EXAMS_MODULE: "Exams & Results",
  ACADEMY_COLLEGE_RESULTS_MODULE: "Results",
  ACADEMY_COLLEGE_FEES_MODULE: "Fees & Payments",
  ACADEMY_COLLEGE_LEDGER_MODULE: "Fees",
  ACADEMY_COLLEGE_LIBRARY_MODULE: "Library",
  ACADEMY_COLLEGE_TRANSPORT_MODULE: "Transport",
  ACADEMY_COLLEGE_HOSTEL_MODULE: "Hostel",
  ACADEMY_COLLEGE_COMMUNICATION_MODULE: "Communication",
  ACADEMY_COLLEGE_SAFETY_MODULE: "My Safety",
  ACADEMY_COLLEGE_HR_MODULE: "Staff",
  ACADEMY_COLLEGE_ACCESS_CONTROL_MODULE: "Users & Roles",
  ACADEMY_COLLEGE_DIRECTORY_MODULE: "Students",
  ACADEMY_COLLEGE_ACCOUNT_ADMIN_MODULE: "Users & Roles",
  ACADEMY_COLLEGE_AUDIT_MODULE: "Audit Trail",
  ACADEMY_COLLEGE_COMPLIANCE_MODULE: "Compliance",
  ACADEMY_COLLEGE_COMMUNITY_MODULE: "K-Links",
  ACADEMY_COLLEGE_NOTICES_MODULE: "Dashboard",
  ACADEMY_COLLEGE_REPORTS_MODULE: "Reports",
  ACADEMY_COLLEGE_LIVE_SAFETY_MAP_MODULE: "Live Safety Map",
  ACADEMY_COLLEGE_ASSESSMENT_MODULE: "Exams & Results",
  ACADEMY_COLLEGE_REPORT_CARD_MODULE: "Exams & Results",
  ACADEMY_SCHOOL_TEST_EMAIL: "school.admin@gaintacademy.com",
  ACADEMY_SCHOOL_TEST_PASSWORD: demoPassword,
  ACADEMY_UNIVERSITY_TEST_EMAIL: "admin@gaintacademy.com",
  ACADEMY_UNIVERSITY_TEST_PASSWORD: demoPassword,
};
// Match backend demo seed accounts in the isolated acceptance database.
const roleAccounts = Object.fromEntries(
  ["SCHOOL", "COLLEGE", "UNIVERSITY"].flatMap(edition =>
    Object.entries({
      ADMIN: "admin", FACULTY: "teacher", STUDENT: "student",
      PARENT: "parent", ACCOUNTS: "accounts", HR: "hr",
      CAMPUS: "campus", AUDITOR: "auditor",
    }).flatMap(([role, account]) => {
      const prefix = `ACADEMY_${edition}_${role}_`;
      const emailPrefix = edition === "UNIVERSITY" ? "" : edition.toLowerCase() + ".";
      return [
        [prefix + "EMAIL", `${emailPrefix}${account}@gaintacademy.com`],
        [prefix + "PASSWORD", demoPassword],
      ];
    })
  )
);
const env = {
  ...collegeTest,
  ...roleAccounts,
  ...process.env,
  DATABASE_URL: `sqlite:///${path.join(tempDir, "acceptance.db")}`,
  SECRET_KEY: randomBytes(32).toString("hex"),
  ENABLE_DEMO_SEED: "true",
  AUTH_TEST_MODE: "true",
  DOCUMENT_REQUIRE_CLAMAV: "false",
  VITE_API_URL: apiUrl,
  ACADEMY_WEB: webUrl,
  ACADEMY_EVIDENCE: evidenceDir,
  COMM_API_URL: apiUrl,
  COMM_WEB_URL: webUrl,
  COMM_EVIDENCE: evidenceDir,
  COMPLIANCE_API_URL: apiUrl,
  COMPLIANCE_WEB_URL: webUrl,
  COMPLIANCE_EVIDENCE: evidenceDir,
  HR_API_URL: apiUrl,
  HR_WEB_URL: webUrl,
  HR_EVIDENCE: evidenceDir,
};
Object.assign(process.env, env);

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.cjs",
  globalSetup: "./e2e/global-setup.js",
  globalTeardown: "./e2e/global-teardown.js",
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: "list",
  outputDir: path.join(process.cwd(), "test-results"),
  use: {
    baseURL: webUrl,
    browserName: "chromium",
    headless: true,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: `"${python}" -m uvicorn app.main:app --host 127.0.0.1 --port 8199`,
      cwd: path.resolve("..", "backend"),
      url: `${apiUrl}/health`,
      env,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: "npm run dev -- --host 127.0.0.1 --port 5179 --strictPort --bypass-lock",
      cwd: process.cwd(),
      url: webUrl,
      env,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
