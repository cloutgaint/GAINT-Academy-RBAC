import test from "node:test";
import assert from "node:assert/strict";

test("English, Telugu and Hindi contain the common mobile navigation", async () => {
  const storage = new Map();
  global.localStorage = { getItem: (k) => storage.get(k) || null, setItem: (k, v) => storage.set(k, v) };
  global.document = { documentElement: {} };
  global.window = { dispatchEvent() {} };
  const { setLanguage, t } = await import("../src/i18n.js");
  setLanguage("en"); assert.equal(t("home"), "Home");
  setLanguage("te"); assert.equal(t("home"), "హోమ్");
  setLanguage("hi"); assert.equal(t("home"), "होम");
});
