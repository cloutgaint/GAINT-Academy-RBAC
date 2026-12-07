import test from "node:test";
import assert from "node:assert/strict";
import {navigationTranslations,setLanguage,t} from "../src/i18n.js";
test("navigation translations preserve English and localize both supported languages",()=>{globalThis.document={documentElement:{}};globalThis.localStorage={setItem(){}};globalThis.window={dispatchEvent(){}};for(const [index,lang] of ["en","te","hi"].entries()){setLanguage(lang);for(const row of navigationTranslations)assert.equal(t(row[0]),row[index]);assert.equal(t("Unknown custom name"),"Unknown custom name");}setLanguage("en");});
