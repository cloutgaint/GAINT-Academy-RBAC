import {cancelNativeSync} from "./native-sync.js";
import {stopPush, configurePush, initializePush} from "./push-registration.js";
import {backgroundTracking} from "./background-tracking.js";
import React, { useEffect, useState } from "react";
import { api } from "./api";
import { session } from "./session.js";
import Login from "./components/Login";
import Shell from "./components/Shell";
import { clearOfflineScope, configureOffline, syncOffline, offlineStatus } from "./offline.js";
import {startAutomaticSync} from "./automatic-sync.js";
import {biometric} from "./biometric.js";
import {t} from "./i18n.js";

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lock, setLock] = useState(null);
  async function restore() {
    setLoading(true);
    setError("");
    setLock(null);
    try {
      // Fingerprint unlock gates decryption of the saved native session.
      if (session.restore && biometric.isEnabled()) {
        const unlocked = await biometric.unlock({ title: t("Unlock GAINT Academy"), subtitle: t("Confirm your fingerprint to continue"), cancelLabel: t("Use password") });
        if (!unlocked.ok) { setLock(unlocked); return; }
      }
      const token = session.restore
        ? await session.restore()
        : session.getToken();
      if (token) {
        const r = await api.get("/api/v1/auth/me");
        if (session.getToken() === token) { configureOffline(r.data, () => session.getToken()); setUser(r.data); syncOffline((config) => api(config)).catch(() => {}); }
      }
    } catch (e) {
      if (e?.response?.status !== 401)
        setError(
          "Unable to restore session. Retry or clear the saved session.",
        );
    } finally {
      setLoading(false);
    }
  }
  async function logout() {
    if(user){
      try {
        const queued=await offlineStatus();
        if((queued.pending||queued.conflicts)&&!window.confirm("Unsynchronized records will be removed from this device when you sign out. Sign out anyway?"))return;
      }catch{if(!window.confirm("Unable to check unsynchronized records. Sign out anyway?"))return;}
    }
    // Capture and invalidate the scope before React unmounts the signed-in UI.
    const offlineCleanup = clearOfflineScope().then(() => null, error => error);
    await cancelNativeSync().catch(() => {});
    await backgroundTracking.stop().catch(()=>{});
    await biometric.disable();
    setLoading(true);
    setUser(null);
    setError("");
    try {
      // Clear local credentials first so leaving the page mid-request cannot keep the session alive.
      const refreshToken = session.getRefreshToken?.();
      await stopPush().catch(()=>{});
      try { const cleanupError = await offlineCleanup; if (cleanupError) throw cleanupError; }
      finally { await session.clearToken(); configurePush(null); }
      if (refreshToken)
        await api
          .post("/api/v1/auth/logout", { refresh_token: refreshToken })
          .catch(() => {});
    } catch {
      setError("Secure session removal failed. Retry clearing the session.");
    } finally {
      setLoading(false);
    }
  }
  async function requestDeletion() {
    const queued = await offlineStatus().catch(() => null);
    if (!queued || queued.pending || queued.conflicts) {
      window.alert("Resolve pending or conflicting offline records before requesting account deletion.");
      return;
    }
    if (!window.confirm("Request account deletion and disable your sign-in access? Your institution will review records that must be retained.")) return;
    const confirmation = window.prompt("Type DELETE MY ACCOUNT to confirm");
    if (confirmation !== "DELETE MY ACCOUNT") return;
    const password = window.prompt("Enter your current password");
    if (!password) return;
    try {
      await api.post("/api/v1/auth/account/deletion-request", { password, confirmation });
      await cancelNativeSync().catch(() => {});
      await backgroundTracking.stop().catch(() => {});
      await stopPush().catch(() => {});
      await biometric.disable();
      await clearOfflineScope();
      await session.clearToken();
      configurePush(null);
      setUser(null);
      window.alert("Deletion request accepted. Account access is disabled pending records review.");
    } catch (error) {
      window.alert(typeof error?.response?.data?.detail === "string" ? error.response.data.detail : "Request failed. Account not changed.");
    }
  }
  useEffect(() => {
    const expired = () => {
      configurePush(null);
      clearOfflineScope().catch(() => {});
      setUser(null);
    };
    const storageError = () => {
      configurePush(null);
      clearOfflineScope().catch(() => {});
      setUser(null);
      setError(
        "Secure session removal failed. Clear the saved session before signing in.",
      );
    };
    window.addEventListener("gaint:session-expired", expired);
    window.addEventListener("gaint:session-storage-error", storageError);
    initializePush().catch(() => {});
    restore();
    return () => {
      window.removeEventListener("gaint:session-expired", expired);
      window.removeEventListener("gaint:session-storage-error", storageError);
    };
  }, []);
  useEffect(() => {
    configureOffline(user, () => session.getToken());
    configurePush(user);
    if (user) return startAutomaticSync({sync: options => syncOffline(config => api(config), options), events: window, document, network: globalThis.Capacitor?.Plugins?.Network});
  }, [user?.id, user?.tenant_id, user?.campus_id, user?.role]);
  if (loading) return <div className="center">Loading GAINT Academy...</div>;
  if (error)
    return (
      <div className="center">
        <div role="alert">
          {error}
          <button onClick={restore}>Retry</button>
          <button onClick={logout}>Clear saved session</button>
        </div>
      </div>
    );
  if (lock)
    return (
      <div className="center">
        <div role="alert">
          <p>{t(lock.message)}</p>
          {!lock.requirePassword && <button onClick={restore}>{t("Unlock with fingerprint")}</button>}
          <button onClick={() => setLock(null)}>{t("Sign in with password")}</button>
        </div>
      </div>
    );
  if (!user) return <Login onLogin={setUser} />;
  return (
    <Shell
      key={`${user.tenant_id}:${user.campus_id}:${user.role}`}
      user={user}
      onLogout={logout}
      onDeleteAccount={requestDeletion}
      onUserChange={setUser}
    />
  );
}
