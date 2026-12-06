import { randomBytes } from "node:crypto";
import path from "node:path";
import { defineConfig } from "@playwright/test";
import { evidenceDir, prepare, tempDir } from "./e2e/test-environment.js";

if (!process.argv.includes("--list")) prepare();

const apiUrl = "http://127.0.0.1:8199";
const webUrl = "http://127.0.0.1:5179";
const python = process.env.PYTHON || path.resolve("..", ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
const env = {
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
      command: "npm run dev -- --host 127.0.0.1 --port 5179 --strictPort",
      cwd: process.cwd(),
      url: webUrl,
      env,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
