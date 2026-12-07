import { cleanup } from "./test-environment.js";

export default async function globalTeardown() {
  // Playwright stops its web servers after global teardown. Windows must release
  // the SQLite file handles before the guarded temporary-directory removal.
  if (process.env.PRESERVE_E2E_ARTIFACTS !== "1") process.once("exit", cleanup);
}
