package com.gaint.academy;

public class BiometricRulesTest {
    private static int checks=0;
    private static void check(boolean condition) {checks++;if(!condition)throw new AssertionError("Biometric rule check "+checks+" failed");}
    private static void eq(String expected,String actual) {check(expected.equals(actual));}
    public static void main(String[] args) {
        // Availability: androidx.biometric 1.1.0 BiometricManager values.
        eq("available",BiometricRules.availability(0));
        eq("not-enrolled",BiometricRules.availability(11));
        eq("no-hardware",BiometricRules.availability(12));
        eq("hardware-unavailable",BiometricRules.availability(1));
        eq("security-update-required",BiometricRules.availability(15));
        eq("unsupported",BiometricRules.availability(-2));
        eq("unknown",BiometricRules.availability(-1));
        eq("unknown",BiometricRules.availability(999));
        // Prompt errors: androidx.biometric 1.1.0 BiometricPrompt values.
        for(int cancel:new int[]{5,10,13}) eq("cancelled",BiometricRules.errorCode(cancel));
        eq("timeout",BiometricRules.errorCode(3));
        eq("lockout",BiometricRules.errorCode(7));
        eq("lockout-permanent",BiometricRules.errorCode(9));
        eq("not-enrolled",BiometricRules.errorCode(11));
        eq("no-hardware",BiometricRules.errorCode(12));
        eq("hardware-unavailable",BiometricRules.errorCode(1));
        eq("security-update-required",BiometricRules.errorCode(15));
        for(int other:new int[]{2,4,8,14,-1,42}) eq("failed",BiometricRules.errorCode(other));
        // Messages never echo raw platform text and always exist.
        for(String code:new String[]{"not-enrolled","no-hardware","hardware-unavailable","security-update-required","unsupported","cancelled","timeout","lockout","lockout-permanent","key-invalidated","busy","invalid-options","failed",null,"other"}) {
            String message=BiometricRules.message(code);
            check(message!=null&&!message.isEmpty());
        }
        eq("Biometric authentication failed",BiometricRules.message("other"));
        // Prompt text validation.
        check(BiometricRules.validPromptText("Unlock GAINT Academy"));
        check(!BiometricRules.validPromptText(null));
        check(!BiometricRules.validPromptText("   "));
        check(!BiometricRules.validPromptText("line\nbreak"));
        check(!BiometricRules.validPromptText("x".repeat(81)));
        check(BiometricRules.validPromptText("x".repeat(80)));
        eq("Default",BiometricRules.promptText(null,"Default"));
        eq("Custom",BiometricRules.promptText("Custom","Default"));
        check(BiometricRules.promptText("",  "Default")==null);
        System.out.println("BiometricRulesTest: "+checks+" checks passed");
    }
}
