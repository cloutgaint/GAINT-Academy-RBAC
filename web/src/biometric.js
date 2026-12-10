// Native fingerprint unlock for the Capacitor app (AcademyBiometric plugin).
// The stored session is only decrypted after a successful strong-biometric prompt.
export const BIOMETRIC_PREFERENCE_KEY = "gaint_biometric_unlock";

const AVAILABILITY = new Set([
  "available",
  "not-enrolled",
  "no-hardware",
  "hardware-unavailable",
  "security-update-required",
  "unsupported",
  "unknown",
  "not-native",
]);
const ERRORS = new Set([
  "cancelled",
  "timeout",
  "lockout",
  "lockout-permanent",
  "not-enrolled",
  "no-hardware",
  "hardware-unavailable",
  "security-update-required",
  "unsupported",
  "key-invalidated",
  "busy",
  "invalid-options",
  "failed",
  "unknown",
  "not-native",
]);
// Codes where retrying the fingerprint prompt cannot succeed; the user must use their password.
const PASSWORD_REQUIRED = new Set([
  "not-enrolled",
  "no-hardware",
  "unsupported",
  "not-native",
  "key-invalidated",
  "lockout-permanent",
  "security-update-required",
]);

export const biometricMessages = {
  available: "Fingerprint unlock is available on this device",
  "not-enrolled":
    "No fingerprint is enrolled on this device. Add one in device settings",
  "no-hardware": "This device has no supported fingerprint hardware",
  "hardware-unavailable":
    "Fingerprint hardware is currently unavailable. Try again shortly",
  "security-update-required":
    "A security update is required before fingerprints can be used",
  unsupported: "Fingerprint unlock is not supported on this device",
  "not-native": "Fingerprint unlock is only available in the mobile app",
  unknown: "Fingerprint availability could not be determined",
  cancelled: "Fingerprint unlock cancelled",
  timeout: "Fingerprint unlock timed out",
  lockout: "Too many attempts. Try again later",
  "lockout-permanent":
    "Fingerprint is locked. Unlock the device with its screen lock, then sign in with your password",
  "key-invalidated":
    "Fingerprint enrollment changed. Sign in with your password to re-enable fingerprint unlock",
  busy: "Fingerprint unlock is already in progress",
  "invalid-options": "Fingerprint unlock could not be started",
  failed: "Fingerprint unlock failed",
};

const normalize = (value, allowed, fallback) =>
  typeof value === "string" && allowed.has(value) ? value : fallback;
const failure = (code) => ({
  ok: false,
  code,
  message: biometricMessages[code] || biometricMessages.failed,
  requirePassword: PASSWORD_REQUIRED.has(code),
});

export function createBiometric({
  platform = globalThis.Capacitor,
  storage = globalThis.localStorage,
} = {}) {
  const plugin = () =>
    platform?.isNativePlatform?.() === true
      ? platform?.Plugins?.AcademyBiometric
      : null;
  const native = () => platform?.isNativePlatform?.() === true;

  async function availability() {
    const p = plugin();
    if (!p)
      return {
        available: false,
        reason: native() ? "unsupported" : "not-native",
        fingerprint: false,
      };
    try {
      const result = await p.isAvailable();
      const reason = normalize(result?.reason, AVAILABILITY, "unknown");
      return {
        available: result?.available === true && reason === "available",
        reason,
        fingerprint: result?.fingerprint === true,
      };
    } catch {
      return { available: false, reason: "unknown", fingerprint: false };
    }
  }

  async function authenticate(text = {}) {
    const p = plugin();
    if (!p) return failure(native() ? "unsupported" : "not-native");
    try {
      const result = await p.authenticate({
        title: text.title,
        subtitle: text.subtitle,
        cancelLabel: text.cancelLabel,
      });
      return result?.authenticated === true ? { ok: true } : failure("failed");
    } catch (error) {
      return failure(normalize(error?.code, ERRORS, "failed"));
    }
  }

  const isEnabled = () => {
    try {
      return storage?.getItem(BIOMETRIC_PREFERENCE_KEY) === "1";
    } catch {
      return false;
    }
  };

  async function disable() {
    try {
      storage?.removeItem(BIOMETRIC_PREFERENCE_KEY);
    } catch {
      /* storage unavailable */
    }
    try {
      await plugin()?.reset?.();
    } catch {
      /* key already absent */
    }
  }

  // Enabling requires available hardware, an enrolled fingerprint and one successful prompt.
  async function enable(text) {
    const status = await availability();
    if (!status.available) return failure(status.reason);
    const result = await authenticate(text);
    if (!result.ok) {
      if (result.code === "key-invalidated") await disable();
      return result;
    }
    storage.setItem(BIOMETRIC_PREFERENCE_KEY, "1");
    return result;
  }

  // Gate for restoring the saved session at launch.
  async function unlock(text) {
    if (!isEnabled()) return { ok: true, skipped: true };
    const status = await availability();
    if (!status.available) return failure(status.reason);
    const result = await authenticate(text);
    if (!result.ok && result.code === "key-invalidated") await disable();
    return result;
  }

  return { availability, authenticate, isEnabled, enable, disable, unlock };
}

export const biometric = createBiometric();
