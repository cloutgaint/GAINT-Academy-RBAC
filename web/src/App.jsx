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

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  async function restore() {
    setLoading(true);
    setError("");
    try {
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
  if (!user) return <Login onLogin={setUser} />;
  return (
    <Shell
      key={`${user.tenant_id}:${user.campus_id}:${user.role}`}
      user={user}
      onLogout={logout}
      onUserChange={setUser}
    />
  );
}
