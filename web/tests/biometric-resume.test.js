import {test} from "node:test";
import assert from "node:assert/strict";
import {guardBiometricResume} from "../src/biometric-resume.js";

test("returning from background locks an enabled authenticated session and requests unlock", () => {
  const document = new EventTarget();
  document.visibilityState = "visible";
  let authenticated = true, enabled = true, locks = 0, resumes = 0;
  const stop = guardBiometricResume({
    document,
    isBiometricEnabled: () => enabled,
    hasUser: () => authenticated,
    onLock: () => { authenticated = false; locks++; },
    onResume: () => resumes++,
  });
  document.visibilityState = "hidden";
  document.dispatchEvent(new Event("visibilitychange"));
  document.visibilityState = "visible";
  document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(locks, 1);
  assert.equal(resumes, 1);
  stop();
});

test("does not lock a signed-out or non-biometric session and removes its listener", () => {
  const document = new EventTarget();
  document.visibilityState = "visible";
  let authenticated = true, enabled = false, locks = 0, resumes = 0;
  const stop = guardBiometricResume({
    document,
    isBiometricEnabled: () => enabled,
    hasUser: () => authenticated,
    onLock: () => locks++,
    onResume: () => resumes++,
  });
  document.visibilityState = "hidden";
  document.dispatchEvent(new Event("visibilitychange"));
  document.visibilityState = "visible";
  document.dispatchEvent(new Event("visibilitychange"));
  enabled = true;
  authenticated = false;
  document.visibilityState = "hidden";
  document.dispatchEvent(new Event("visibilitychange"));
  stop();
  document.visibilityState = "visible";
  document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(locks, 0);
  assert.equal(resumes, 0);
});
