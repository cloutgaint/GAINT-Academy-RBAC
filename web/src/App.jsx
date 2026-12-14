import {cancelNativeSync} from "./native-sync.js";
import {stopPush, configurePush, initializePush} from "./push-registration.js";
import {backgroundTracking} from "./background-tracking.js";
import React, { useEffect, useRef, useState } from "react";
import { api } from "./api";
import { session } from "./session.js";
import Login from "./components/Login";
import Shell from "./components/Shell";

export default function App(){
  const [user,setUser]=useState(null);
  const [loading,setLoading]=useState(true);

  useEffect(()=>{
    const token=localStorage.getItem("gaint_token");
    if(!token){setLoading(false);return;}
    api.get("/api/v1/auth/me")
      .then(r=>setUser(r.data))
      .catch(()=>localStorage.removeItem("gaint_token"))
      .finally(()=>setLoading(false));
  },[]);

  if(loading) return <div className="center">Loading GAINT Academy...</div>;
  if(!user) return <Login onLogin={setUser}/>;
  return <Shell user={user} onLogout={()=>{
    localStorage.removeItem("gaint_token");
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
    return guardBiometricResume({
      document,
      isBiometricEnabled: () => biometric.isEnabled(),
      hasUser: () => Boolean(activeUser.current),
      onLock: () => {
        activeUser.current = null;
        setUser(null);
        setLock({
          message: "Biometric unlock is required to resume",
          requirePassword: false,
        });
      },
      onResume: restore,
    });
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
          {!lock.requirePassword && <button onClick={restore}>{t("Unlock with biometrics")}</button>}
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
      onDeleteAccount={() => user.role === "Institution Admin" ? setRetentionOpen(true) : setDeletionOpen(true)}
      onUserChange={setUser}
    />
    {retentionOpen && user.role === "Institution Admin" && !offlineExpiry && <RetentionReview key={`${user.id}:${user.tenant_id}:${user.campus_id}`} onClose={() => setRetentionOpen(false)} />}
    {deletionOpen && user.role !== "Institution Admin" && <section role="dialog" aria-label={t("Request account deletion")}>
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
