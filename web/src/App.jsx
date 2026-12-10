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
import {createOfflineGrant, verifyOfflineGrant} from "./offline-access.js";

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lock, setLock] = useState(null);
  const [offlineExpiry, setOfflineExpiry] = useState(null);
  useEffect(() => {
    if (!offlineExpiry) return;
    const revalidate = () => { setOfflineExpiry(null); setUser(null); restore(); };
    const timer = setTimeout(revalidate, Math.max(0, offlineExpiry - Date.now()));
    window.addEventListener("online", revalidate);
    return () => { clearTimeout(timer); window.removeEventListener("online", revalidate); };
  }, [offlineExpiry]);
  async function restore() {
    setLoading(true);
    setOfflineExpiry(null);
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
        try {
          const r = await api.get("/api/v1/auth/me");
          if (r.headers?.["x-gaint-offline"]) throw new Error("Cached identity requires a valid offline grant");
          const activeToken = session.getToken();
          if (!activeToken) return;
          if (session.saveOfflineGrant && !r.headers?.["x-gaint-offline"]) {
            try { await session.saveOfflineGrant(await createOfflineGrant(r.data, activeToken)); }
            catch { await session.clearOfflineGrant?.().catch(() => {}); }
          }
          if (session.getToken() !== activeToken) return;
          configureOffline(r.data, () => session.getToken());
          setUser(r.data);
          syncOffline(config => api(config)).catch(() => {});
        } catch (failure) {
          if (failure.response || failure.code === "ERR_CANCELED" || navigator.onLine || !session.readOfflineGrant || session.getToken() !== token) throw failure;
          const grant = await verifyOfflineGrant(await session.readOfflineGrant(), token);
          if (!grant || session.getToken() !== token) throw failure;
          configureOffline(grant.user, () => session.getToken());
          setUser(grant.user);
          // Revalidate at expiry or reconnection; never extend an offline lease.
          setOfflineExpiry(grant.expiresAt);
        }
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
    setOfflineExpiry(null);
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
  const [deletionOpen, setDeletionOpen] = useState(false);
  const [deletionBusy, setDeletionBusy] = useState(false);
  async function requestDeletion(event) {
    event.preventDefault();
    if (deletionBusy) return;
    const form = event.currentTarget;
    const {password, confirmation} = Object.fromEntries(new FormData(form));
    if (!password || confirmation !== "DELETE MY ACCOUNT") return;
    setDeletionBusy(true);
    try {
    const queued = await offlineStatus().catch(() => null);
    if (!queued || queued.pending || queued.conflicts) {
      window.alert("Resolve pending or conflicting offline records before requesting account deletion.");
      return;
    }
    try {
      await api.post("/api/v1/auth/account/deletion-request", { password, confirmation });
    } catch (error) {
      window.alert(typeof error?.response?.data?.detail === "string" ? error.response.data.detail : "Unable to confirm request outcome. Contact your institution before retrying.");
      return;
    }
    form.reset();
    setDeletionOpen(false);
    setLoading(true);
    const cleanup = await Promise.allSettled([
      Promise.resolve().then(() => cancelNativeSync()),
      Promise.resolve().then(() => backgroundTracking.stop()),
      Promise.resolve().then(() => stopPush()),
      Promise.resolve().then(() => biometric.disable()),
      Promise.resolve().then(() => clearOfflineScope())
    ]);
    let credentialsCleared = true;
    try { await session.clearToken(); } catch { credentialsCleared = false; }
    configurePush(null);
    setUser(null);
    setLoading(false);
    if (!credentialsCleared || cleanup.some(result => result.status === "rejected")) {
      setError("Account deletion request accepted, but device cleanup failed. Clear the saved session before continuing.");
    } else {
      window.alert("Deletion request accepted. Account access is disabled pending records review.");
    }
    } finally {
      setDeletionBusy(false);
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
    <>
    <Shell
      key={`${user.tenant_id}:${user.campus_id}:${user.role}`}
      user={user}
      onLogout={logout}
      onDeleteAccount={() => setDeletionOpen(true)}
      onUserChange={setUser}
    />
    {deletionOpen && <section role="dialog" aria-label={t("Request account deletion")}>
      <form onSubmit={requestDeletion}>
        <p>{t("Your account access will be disabled pending institution records review.")}</p>
        <label>{t("Current password")}<input name="password" type="password" autoComplete="current-password" required maxLength={72} disabled={deletionBusy} /></label>
        <label>{t("Type DELETE MY ACCOUNT to confirm")}<input name="confirmation" required pattern="DELETE MY ACCOUNT" autoComplete="off" disabled={deletionBusy} /></label>
        <button type="submit" disabled={deletionBusy}>{t("Request account deletion")}</button>
        <button type="button" disabled={deletionBusy} onClick={() => setDeletionOpen(false)}>{t("Cancel")}</button>
      </form>
    </section>}
    </>
  );
}
