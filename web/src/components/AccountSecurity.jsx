import React, { useState } from "react";
import { KeyRound, MailCheck, ShieldCheck, ShieldOff } from "lucide-react";
import { api } from "../api";
import { t } from "../i18n.js";
import { Alert, Button, FIELD, Notice, Panel } from "./auditor-ui.jsx";

// Self-service email one-time-code MFA, backed by /api/v1/auth/mfa/*.
// The backend does not expose the current MFA state, so both actions stay available.
function failure(error, fallback) {
  if (error?.message === "expired") return t("The verification code expired. Send a new code.");
  const detail = error?.response?.data?.detail;
  if (error?.response?.status === 503) return t("Verification email service is unavailable. Try again later.");
  return t(typeof detail === "string" ? detail : fallback);
}

export default function AccountSecurity({ user }) {
  const [challenge, setChallenge] = useState(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function run(action) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (failed) {
      setError(failure(failed, "Request failed"));
    } finally {
      setBusy(false);
    }
  }

  const start = () =>
    run(async () => {
      const { data } = await api.post("/api/v1/auth/mfa/enroll/start");
      setChallenge({ token: data.challenge_token, expiresAt: Date.now() + Number(data.expires_in || 0) * 1000 });
      setCode("");
      setNotice(t("A 6-digit verification code was sent to {{email}}.", { email: user.email }));
    });

  const confirm = (event) => {
    event.preventDefault();
    run(async () => {
      if (challenge.expiresAt && Date.now() > challenge.expiresAt) {
        setChallenge(null);
        throw new Error("expired");
      }
      await api.post("/api/v1/auth/mfa/enroll/confirm", { challenge_token: challenge.token, code });
      setChallenge(null);
      setCode("");
      setNotice(t("Two-step verification is on. You will be asked for an emailed code at each sign-in."));
    });
  };

  const disable = (event) => {
    event.preventDefault();
    if (!window.confirm(t("Turn off two-step verification for your account?"))) return;
    run(async () => {
      await api.delete("/api/v1/auth/mfa", { data: { password } });
      setPassword("");
      setNotice(t("Two-step verification is off."));
    });
  };

  return (
    <section className="account-security grid min-w-0 gap-4" aria-labelledby="account-security-title">
      <header className="grid min-w-0 gap-1">
        <h1 id="account-security-title" className="m-0! flex items-center gap-3 text-xl! font-semibold! text-slate-900 dark:text-slate-50">
          <ShieldCheck size={24} aria-hidden="true" />
          {t("Sign-in security")}
        </h1>
        <p className="m-0! text-sm text-slate-600 dark:text-slate-300">
          {t("Two-step verification sends a one-time code to {{email}} each time you sign in.", { email: user.email })}
        </p>
      </header>
      {error && <Alert>{error}</Alert>}
      <Notice>{notice}</Notice>
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <Panel title="Turn on two-step verification" meta={t("Confirm with a code sent to your email")}>
          {!challenge ? (
            <div>
              <Button variant="primary" disabled={busy} onClick={start}>
                <MailCheck size={16} aria-hidden="true" />
                {t("Send verification code")}
              </Button>
            </div>
          ) : (
            <form className="grid min-w-0 gap-3" onSubmit={confirm}>
              <label className="grid min-w-0 gap-1 text-sm font-medium text-slate-700 dark:text-slate-200">
                {t("Verification code")}
                <input
                  className={FIELD}
                  required
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="\d{6}"
                  maxLength={6}
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" variant="primary" disabled={busy || code.length !== 6}>
                  <ShieldCheck size={16} aria-hidden="true" />
                  {t("Turn on")}
                </Button>
                <Button disabled={busy} onClick={start}>{t("Resend code")}</Button>
                <Button disabled={busy} onClick={() => { setChallenge(null); setCode(""); }}>{t("Cancel")}</Button>
              </div>
            </form>
          )}
        </Panel>
        <Panel title="Turn off two-step verification" meta={t("Requires your current password")}>
          <form className="grid min-w-0 gap-3" onSubmit={disable}>
            <label className="grid min-w-0 gap-1 text-sm font-medium text-slate-700 dark:text-slate-200">
              {t("Current password")}
              <input
                className={FIELD}
                required
                type="password"
                autoComplete="current-password"
                maxLength={72}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            <div>
              <Button type="submit" disabled={busy || !password}>
                <ShieldOff size={16} aria-hidden="true" />
                {t("Turn off")}
              </Button>
            </div>
          </form>
        </Panel>
      </div>
      <p className="m-0! flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <KeyRound size={14} aria-hidden="true" />
        {t("Changes to two-step verification are recorded in the institution audit trail.")}
      </p>
    </section>
  );
}
