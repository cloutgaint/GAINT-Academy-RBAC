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

test("communication navigation translations contain real Telugu and Hindi text", async () => {
  const {setLanguage,t}=await import("../src/i18n.js");
  const labels=["K-Links","Webinars","Campus Tube","Photo Gallery","Feedback Surveys","Extra Curricular","Discussion Forum","Question Banks","Campus News","E-Circulars","Mailing Groups","Birthday Greetings"];
  for(const [language,script] of [["te",/\p{Script=Telugu}/u],["hi",/\p{Script=Devanagari}/u]]){
    setLanguage(language);
    for(const label of labels){assert.match(t(label),script,label);assert.doesNotMatch(t(label),/\?{2,}/);}
  }
  setLanguage("en");
});
