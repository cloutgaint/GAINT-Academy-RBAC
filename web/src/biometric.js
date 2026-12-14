// Native biometric unlock for the Capacitor app (AcademyBiometric plugin).
// The stored session is encrypted with a key protected by the same biometric credential.
export const BIOMETRIC_PREFERENCE_KEY = "gaint_biometric_unlock";

const AVAILABILITY = new Set([
  "available",
  "not-enrolled",
  "no-hardware",
  "hardware-unavailable",
  "security-update-required",
  "lockout-permanent",
  "lockout",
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
// Codes where retrying biometrics cannot succeed; the user must use their password.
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
  available: "Biometric authentication is available on this device",
  "not-enrolled":
    "No fingerprint or Face ID is enrolled on this device. Add one in device settings",
  "no-hardware": "This device has no supported biometric hardware",
  "hardware-unavailable":
    "Biometric hardware is currently unavailable. Try again shortly",
  "security-update-required":
    "A security update is required before biometrics can be used",
  unsupported: "Biometric unlock is not supported on this device",
  "not-native": "Biometric unlock is only available in the mobile app",
  unknown: "Biometric availability could not be determined",
  cancelled: "Biometric unlock cancelled",
  timeout: "Biometric unlock timed out",
  lockout: "Too many attempts. Try again later",
  "lockout-permanent":
    "Biometric authentication is locked. Unlock the device with its screen lock, then sign in with your password",
  "key-invalidated":
    "Biometric enrollment changed. Sign in with your password to re-enable biometric unlock",
  busy: "Biometric unlock is already in progress",
  "invalid-options": "Biometric unlock could not be started",
  failed: "Biometric unlock failed",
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
  const sessionPlugin = () =>
    platform?.isNativePlatform?.() === true
      ? platform?.Plugins?.AcademySession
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

  async function disable({ clearSession = false } = {}) {
    if (isEnabled() && !clearSession) {
      const status = await availability();
      if (!status.available) return failure(status.reason);
      const authenticated = await authenticate();
      if (!authenticated.ok) return authenticated;
      try {
        const configure = sessionPlugin()?.configureBiometric;
        if (typeof configure !== "function") return failure("unsupported");
        await configure({ enabled: false });
      } catch {
        return failure("failed");
      }
    }
    try {
      storage?.removeItem(BIOMETRIC_PREFERENCE_KEY);
    } catch {
      return failure("failed");
    }
    try {
      await plugin()?.reset?.();
    } catch {
      return failure("failed");
    }
    return { ok: true };
  }

  // Enabling requires available hardware, enrolled biometrics and one successful prompt.
  async function enable(text) {
    const status = await availability();
    if (!status.available) return failure(status.reason);
    const result = await authenticate(text);
    if (!result.ok) {
      if (result.code === "key-invalidated") {
        await sessionPlugin()?.resetBiometric?.();
        await disable({ clearSession: true });
      }
      return result;
    }
    try {
      const configure = sessionPlugin()?.configureBiometric;
      if (typeof configure !== "function") return failure("unsupported");
      await configure({ enabled: true });
    } catch {
      return failure("failed");
    }
    storage.setItem(BIOMETRIC_PREFERENCE_KEY, "1");
    return result;
  }

  // The native session store also protects its ciphertext with this authenticated key.
  async function unlock(text) {
    if (!isEnabled()) return { ok: true, skipped: true };
    const status = await availability();
    if (!status.available) return failure(status.reason);
    const result = await authenticate(text);
    if (result.ok) {
      try {
        const configure = sessionPlugin()?.configureBiometric;
        if (typeof configure !== "function") return failure("unsupported");
        await configure({ enabled: true });
      } catch {
        return failure("failed");
      }
    } else if (result.code === "key-invalidated") {
      await sessionPlugin()?.resetBiometric?.();
      await disable({ clearSession: true });
    }
    return result;
  }

  return { availability, authenticate, isEnabled, enable, disable, unlock };
}

export const biometric = createBiometric();
