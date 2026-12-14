import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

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

test("communication navigation translations contain real Telugu and Hindi text", async () => {
  const {setLanguage,t}=await import("../src/i18n.js");
  const labels=["K-Links","Webinars","Campus Tube","Photo Gallery","Feedback Surveys","Extra Curricular","Discussion Forum","Question Banks","Campus News","E-Circulars","Mailing Groups","Birthday Greetings"];
  for(const [language,script] of [["te",/\p{Script=Telugu}/u],["hi",/\p{Script=Devanagari}/u]]){
    setLanguage(language);
    for(const label of labels){assert.match(t(label),script,label);assert.doesNotMatch(t(label),/\?{2,}/);}
  }
  setLanguage("en");
});

test("module screen translation calls have Telugu and Hindi text", async () => {
  const {
    setLanguage,
    t,
    roleModuleTranslations,
    accessAccountTranslations,
    moduleScreenTranslations,
    businessModuleTranslations,
  } = await import("../src/i18n.js");
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "../src/components");
  const files = [
    "RoleWorkflows.jsx",
    "CommunityWorkspace.jsx",
    "IdentityDocuments.jsx",
    "InstitutionSettings.jsx",
    "RoleModule.jsx",
    "AccessControl.jsx",
    "AccountAdmin.jsx",
  ];
  const keys = new Set();
  const catalogs = [
    ...roleModuleTranslations,
    ...accessAccountTranslations,
    ...moduleScreenTranslations,
    ...businessModuleTranslations,
  ];
  for (const file of files) {
    const source = readFileSync(resolve(root, file), "utf8");
    for (const match of source.matchAll(/\bt\("((?:[^"\\]|\\.)*)"/g)) {
      keys.add(match[1].replaceAll('\\"', '"'));
    }
  }
  for (const key of [
    "Hierarchy down to {{level}}",
    "Delete {{name}}?",
    "Role for {{name}}",
    "Account {{number}}",
  ]) {
    keys.add(key);
  }

  for (const [language, script] of [
    ["te", /\p{Script=Telugu}/u],
    ["hi", /\p{Script=Devanagari}/u],
  ]) {
    setLanguage(language);
    for (const key of keys) {
      if (!/[A-Za-z]/.test(key.replace(/\{\{\w+\}\}/g, ""))) continue;
      assert.notEqual(t(key), key, `${language}: ${key}`);
      assert.match(t(key), script, `${language}: ${key}`);
    }
    for (const [english, telugu, hindi] of catalogs) {
      if (!/[A-Za-z]/.test(english.replace(/\{\{\w+\}\}/g, ""))) continue;
      const translated = language === "te" ? telugu : hindi;
      assert.match(translated, script, `${language}: ${english}`);
    }
  }
  setLanguage("en");
});
