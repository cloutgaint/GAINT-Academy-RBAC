import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

const workspaceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const workspaceId = createHash("sha256")
  .update(`${process.getuid?.() ?? "user"}:${workspaceRoot}`)
  .digest("hex")
  .slice(0, 12);
process.env.ACADEMY_E2E_TEMP ||= process.argv.includes("--list")
  ? path.join(tmpdir(), `gaint-academy-e2e-${workspaceId}-list`)
  : mkdtempSync(path.join(tmpdir(), `gaint-academy-e2e-${workspaceId}-`));

export const tempDir = process.env.ACADEMY_E2E_TEMP;
export const evidenceDir = path.join(tempDir, "evidence");

export function prepare() {
  mkdirSync(path.join(evidenceDir, "screens"), { recursive: true });
}

export function cleanup() {
  if (
    path.dirname(tempDir) !== tmpdir() ||
    !path.basename(tempDir).startsWith("gaint-academy-e2e-")
  ) {
    throw new Error("Refusing to remove an unexpected E2E temporary directory");
  }
  rmSync(tempDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
