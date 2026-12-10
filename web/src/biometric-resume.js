export function guardBiometricResume({
  document,
  isBiometricEnabled,
  hasUser,
  onLock,
  onResume,
}) {
  let backgrounded = false;
  const handleVisibility = () => {
    if (document.visibilityState === "hidden") {
      if (hasUser() && isBiometricEnabled()) {
        backgrounded = true;
        onLock();
      }
      return;
    }
    if (backgrounded) {
      backgrounded = false;
      onResume();
    }
  };
  document.addEventListener("visibilitychange", handleVisibility);
  return () => document.removeEventListener("visibilitychange", handleVisibility);
}
