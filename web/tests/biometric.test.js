import {test} from "node:test";
import assert from "node:assert/strict";
import {createBiometric, BIOMETRIC_PREFERENCE_KEY} from "../src/biometric.js";

const memoryStorage = () => { const m = new Map(); return {getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), map: m}; };
const nativePlatform = plugin => ({isNativePlatform: () => true, Plugins: {AcademyBiometric: plugin, AcademySession: {configureBiometric: async () => {}, resetBiometric: async () => {}}}});
const rejection = code => Object.assign(new Error("native message"), {code});

test("web browser reports biometrics as not native and never prompts", async () => {
  const b = createBiometric({platform: {isNativePlatform: () => false, Plugins: {AcademyBiometric: {authenticate: () => assert.fail("prompted")}}}, storage: memoryStorage()});
  assert.deepEqual(await b.availability(), {available: false, reason: "not-native", fingerprint: false});
  const result = await b.authenticate();
  assert.equal(result.ok, false); assert.equal(result.code, "not-native"); assert.equal(result.requirePassword, true);
});

test("native platform without the plugin is unsupported", async () => {
  const b = createBiometric({platform: {isNativePlatform: () => true, Plugins: {}}, storage: memoryStorage()});
  assert.equal((await b.availability()).reason, "unsupported");
});

test("availability maps hardware and enrollment states", async () => {
  for (const reason of ["available", "not-enrolled", "no-hardware", "hardware-unavailable", "security-update-required", "unsupported"]) {
    const b = createBiometric({platform: nativePlatform({isAvailable: async () => ({available: reason === "available", reason, fingerprint: true})}), storage: memoryStorage()});
    const status = await b.availability();
    assert.equal(status.reason, reason); assert.equal(status.available, reason === "available");
  }
});

test("availability is fail-closed for inconsistent or unknown native results", async () => {
  const b1 = createBiometric({platform: nativePlatform({isAvailable: async () => ({available: true, reason: "not-enrolled"})}), storage: memoryStorage()});
  assert.equal((await b1.availability()).available, false);
  const b2 = createBiometric({platform: nativePlatform({isAvailable: async () => ({available: true, reason: "<script>"})}), storage: memoryStorage()});
  assert.deepEqual(await b2.availability(), {available: false, reason: "unknown", fingerprint: false});
  const b3 = createBiometric({platform: nativePlatform({isAvailable: async () => { throw new Error("bridge"); }}), storage: memoryStorage()});
  assert.equal((await b3.availability()).available, false);
});

test("authenticate succeeds only on an explicit authenticated result", async () => {
  let options;
  const b = createBiometric({platform: nativePlatform({authenticate: async o => { options = o; return {authenticated: true}; }}), storage: memoryStorage()});
  assert.deepEqual(await b.authenticate({title: "Unlock", subtitle: "Confirm", cancelLabel: "Password"}), {ok: true});
  assert.deepEqual(options, {title: "Unlock", subtitle: "Confirm", cancelLabel: "Password"});
  const truthy = createBiometric({platform: nativePlatform({authenticate: async () => ({authenticated: "yes"})}), storage: memoryStorage()});
  assert.equal((await truthy.authenticate()).ok, false);
});

test("authentication errors map to stable codes without echoing native text", async () => {
  const cases = {cancelled: false, timeout: false, lockout: false, "hardware-unavailable": false, "lockout-permanent": true, "not-enrolled": true, "key-invalidated": true, bogus: false};
  for (const [code, requirePassword] of Object.entries(cases)) {
    const b = createBiometric({platform: nativePlatform({authenticate: async () => { throw rejection(code); }}), storage: memoryStorage()});
    const result = await b.authenticate();
    assert.equal(result.ok, false);
    assert.equal(result.code, code === "bogus" ? "failed" : code);
    assert.equal(result.requirePassword, requirePassword);
    assert.notEqual(result.message, "native message");
  }
});

test("enable requires an enrolled fingerprint and a successful prompt", async () => {
  const storage = memoryStorage();
  let prompts = 0;
  const notEnrolled = createBiometric({platform: nativePlatform({isAvailable: async () => ({available: false, reason: "not-enrolled"}), authenticate: async () => { prompts++; }}), storage});
  const r1 = await notEnrolled.enable();
  assert.equal(r1.code, "not-enrolled"); assert.equal(prompts, 0); assert.equal(notEnrolled.isEnabled(), false);

  const cancelled = createBiometric({platform: nativePlatform({isAvailable: async () => ({available: true, reason: "available"}), authenticate: async () => { throw rejection("cancelled"); }}), storage});
  assert.equal((await cancelled.enable()).code, "cancelled"); assert.equal(cancelled.isEnabled(), false);

  const ok = createBiometric({platform: nativePlatform({isAvailable: async () => ({available: true, reason: "available"}), authenticate: async () => ({authenticated: true})}), storage});
  assert.equal((await ok.enable()).ok, true); assert.equal(storage.getItem(BIOMETRIC_PREFERENCE_KEY), "1"); assert.equal(ok.isEnabled(), true);
});

test("enabling and disabling migrates the saved session to and from biometric protection", async () => {
  const storage = memoryStorage();
  const settings = [];
  const platform = nativePlatform({
    isAvailable: async () => ({available: true, reason: "available"}),
    authenticate: async () => ({authenticated: true}),
    reset: async () => {},
  });
  platform.Plugins.AcademySession.configureBiometric = async options => settings.push(options.enabled);
  const b = createBiometric({platform, storage});
  assert.equal((await b.enable()).ok, true);
  assert.deepEqual(settings, [true]);
  assert.equal((await b.disable()).ok, true);
  assert.deepEqual(settings, [true, false]);
  assert.equal(b.isEnabled(), false);
});

test("unlock is skipped when fingerprint unlock is disabled", async () => {
  const b = createBiometric({platform: nativePlatform({isAvailable: () => assert.fail("checked"), authenticate: () => assert.fail("prompted")}), storage: memoryStorage()});
  assert.deepEqual(await b.unlock(), {ok: true, skipped: true});
});

test("unlock prompts when enabled and blocks on failure", async () => {
  const storage = memoryStorage(); storage.setItem(BIOMETRIC_PREFERENCE_KEY, "1");
  let outcome = {authenticated: true};
  const b = createBiometric({platform: nativePlatform({isAvailable: async () => ({available: true, reason: "available"}), authenticate: async () => { if (outcome instanceof Error) throw outcome; return outcome; }}), storage});
  assert.deepEqual(await b.unlock(), {ok: true});
  outcome = rejection("cancelled");
  const cancelled = await b.unlock();
  assert.equal(cancelled.ok, false); assert.equal(cancelled.requirePassword, false); assert.equal(b.isEnabled(), true);
});

test("unlock requires the password when fingerprints were removed", async () => {
  const storage = memoryStorage(); storage.setItem(BIOMETRIC_PREFERENCE_KEY, "1");
  const b = createBiometric({platform: nativePlatform({isAvailable: async () => ({available: false, reason: "not-enrolled"}), authenticate: () => assert.fail("prompted")}), storage});
  const result = await b.unlock();
  assert.equal(result.ok, false); assert.equal(result.code, "not-enrolled"); assert.equal(result.requirePassword, true);
});

test("changed enrollment disables fingerprint unlock and resets the native key", async () => {
  const storage = memoryStorage(); storage.setItem(BIOMETRIC_PREFERENCE_KEY, "1");
  let reset = 0;
  const b = createBiometric({platform: nativePlatform({isAvailable: async () => ({available: true, reason: "available"}), authenticate: async () => { throw rejection("key-invalidated"); }, reset: async () => { reset++; }}), storage});
  const result = await b.unlock();
  assert.equal(result.code, "key-invalidated"); assert.equal(result.requirePassword, true);
  assert.equal(b.isEnabled(), false); assert.equal(reset, 1);
});

test("disable preserves biometric protection when the native session migration cannot run", async () => {
  const storage = memoryStorage(); storage.setItem(BIOMETRIC_PREFERENCE_KEY, "1");
  const b = createBiometric({platform: nativePlatform({reset: async () => { throw new Error("x"); }}), storage});
  const result = await b.disable();
  assert.equal(result.ok, false);
  assert.equal(b.isEnabled(), true);
});

test("every biometric message and control label has Telugu and Hindi text", async () => {
  const {biometricMessages} = await import("../src/biometric.js");
  const {biometricTranslations} = await import("../src/i18n.js");
  const table = new Map(biometricTranslations.map(([en, te, hi]) => [en, {te, hi}]));
  const labels = ["Unlock GAINT Academy", "Confirm your identity to continue", "Use password", "Cancel", "Unlock with biometrics", "Sign in with password", "Biometric unlock", "Enable biometric unlock", "Disable biometric unlock", "Biometric unlock enabled", "Biometric unlock disabled", "Checking biometric availability..."];
  for (const key of [...Object.values(biometricMessages), ...labels]) {
    const entry = table.get(key);
    assert.ok(entry, `missing translation: ${key}`);
    assert.match(entry.te, /[ఀ-౿]/); assert.match(entry.hi, /[ऀ-ॿ]/);
  }
});
