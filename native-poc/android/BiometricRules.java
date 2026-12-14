package com.gaint.academy;

/**
 * Pure mapping rules for the AndroidX biometric API. Values mirror
 * androidx.biometric 1.1.0 BiometricManager / BiometricPrompt constants so the
 * rules can be unit-tested with plain javac (no Android SDK on the classpath).
 */
public final class BiometricRules {
    private BiometricRules() {}

    // BiometricManager.canAuthenticate(...) results.
    static final int STATUS_SUCCESS = 0;
    static final int STATUS_UNKNOWN = -1;
    static final int STATUS_UNSUPPORTED = -2;
    static final int STATUS_HW_UNAVAILABLE = 1;
    static final int STATUS_NONE_ENROLLED = 11;
    static final int STATUS_NO_HARDWARE = 12;
    static final int STATUS_SECURITY_UPDATE_REQUIRED = 15;

    // BiometricPrompt.AuthenticationCallback#onAuthenticationError codes.
    static final int ERROR_HW_UNAVAILABLE = 1;
    static final int ERROR_UNABLE_TO_PROCESS = 2;
    static final int ERROR_TIMEOUT = 3;
    static final int ERROR_NO_SPACE = 4;
    static final int ERROR_CANCELED = 5;
    static final int ERROR_LOCKOUT = 7;
    static final int ERROR_VENDOR = 8;
    static final int ERROR_LOCKOUT_PERMANENT = 9;
    static final int ERROR_USER_CANCELED = 10;
    static final int ERROR_NO_BIOMETRICS = 11;
    static final int ERROR_HW_NOT_PRESENT = 12;
    static final int ERROR_NEGATIVE_BUTTON = 13;
    static final int ERROR_NO_DEVICE_CREDENTIAL = 14;
    static final int ERROR_SECURITY_UPDATE_REQUIRED = 15;

    static final int MAX_PROMPT_TEXT = 80;

    /** Stable availability reason exposed to the web layer. */
    public static String availability(int status) {
        switch (status) {
            case STATUS_SUCCESS: return "available";
            case STATUS_NONE_ENROLLED: return "not-enrolled";
            case STATUS_NO_HARDWARE: return "no-hardware";
            case STATUS_HW_UNAVAILABLE: return "hardware-unavailable";
            case STATUS_SECURITY_UPDATE_REQUIRED: return "security-update-required";
            case STATUS_UNSUPPORTED: return "unsupported";
            default: return "unknown";
        }
    }

    /** Stable error code exposed to the web layer for a prompt error. */
    public static String errorCode(int error) {
        switch (error) {
            case ERROR_USER_CANCELED:
            case ERROR_NEGATIVE_BUTTON:
            case ERROR_CANCELED: return "cancelled";
            case ERROR_TIMEOUT: return "timeout";
            case ERROR_LOCKOUT: return "lockout";
            case ERROR_LOCKOUT_PERMANENT: return "lockout-permanent";
            case ERROR_NO_BIOMETRICS: return "not-enrolled";
            case ERROR_HW_NOT_PRESENT: return "no-hardware";
            case ERROR_HW_UNAVAILABLE: return "hardware-unavailable";
            case ERROR_SECURITY_UPDATE_REQUIRED: return "security-update-required";
            case ERROR_NO_DEVICE_CREDENTIAL:
            case ERROR_UNABLE_TO_PROCESS:
            case ERROR_NO_SPACE:
            case ERROR_VENDOR:
            default: return "failed";
        }
    }

    /** User-facing, non-sensitive message for a stable code. */
    public static String message(String code) {
        if (code == null) return "Biometric authentication failed";
        switch (code) {
            case "not-enrolled": return "No fingerprint is enrolled on this device";
            case "no-hardware": return "This device has no supported biometric hardware";
            case "hardware-unavailable": return "Biometric hardware is currently unavailable";
            case "security-update-required": return "A security update is required before biometrics can be used";
            case "unsupported": return "Biometric authentication is not supported on this device";
            case "cancelled": return "Biometric authentication cancelled";
            case "timeout": return "Biometric authentication timed out";
            case "lockout": return "Too many attempts. Try again later";
            case "lockout-permanent": return "Biometrics are locked. Unlock the device with its screen lock first";
            case "key-invalidated": return "Biometric enrollment changed. Sign in with your password to re-enable fingerprint unlock";
            case "busy": return "Biometric authentication is already in progress";
            case "invalid-options": return "Invalid biometric prompt options";
            default: return "Biometric authentication failed";
        }
    }

    /** Prompt text must be a short, printable, non-blank string. */
    public static boolean validPromptText(String value) {
        if (value == null) return false;
        String trimmed = value.trim();
        if (trimmed.isEmpty() || value.length() > MAX_PROMPT_TEXT) return false;
        for (int i = 0; i < value.length(); i++) {
            if (Character.isISOControl(value.charAt(i))) return false;
        }
        return true;
    }

    /** Returns the requested text when valid, the fallback when absent, or null when invalid. */
    public static String promptText(String value, String fallback) {
        if (value == null) return fallback;
        return validPromptText(value) ? value : null;
    }
}
