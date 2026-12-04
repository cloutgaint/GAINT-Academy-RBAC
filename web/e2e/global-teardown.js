import { cleanup } from "./test-environment.js";

export default async function globalTeardown() {
  if (process.env.PRESERVE_E2E_ARTIFACTS !== "1") cleanup();
}
