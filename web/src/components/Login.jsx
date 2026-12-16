import {t,getLanguage,setLanguage} from "../i18n.js";
import React, { useEffect, useState } from "react";
import {
  GraduationCap,
  BookOpen,
  School,
  Wallet,
  Brain,
  ShieldCheck,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
} from "lucide-react";
import { api } from "../api";
import { session } from "../session.js";
const features = [
  { icon: BookOpen, name: "Academics", color: "bg-blue-50" },
  { icon: School, name: "Campus", color: "bg-violet-50" },
  { icon: Wallet, name: "Finance", color: "bg-green-50" },
  { icon: GraduationCap, name: "Learning", color: "bg-orange-50" },
  { icon: Brain, name: "AI Tools", color: "bg-pink-50" },
  { icon: ShieldCheck, name: "Safety", color: "bg-cyan-50" },
];

export default function Login({ onLogin }) {
  const [language,setLocalLanguage]=useState(getLanguage);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [challenge, setChallenge] = useState("");
  const [code, setCode] = useState("");
  const [recoveryMode, setRecoveryMode] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token");
    if (token) {
      setResetToken(token);
      setRecoveryMode("reset");
    }
  }, []);
  async function completeLogin(data) {
    await session.setTokens(data.access_token, data.refresh_token);
    onLogin(data.user);
  }
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");

    try {
      const { data } = await api.post("/api/v1/auth/login", {
        email,
        password,
      });

      if (data.mfa_required) {
        setChallenge(data.challenge_token);
        return;
      }
      await completeLogin(data);
    } catch (err) {
      const detail = err?.response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Login failed");
    } finally {
      setBusy(false);
    }
  }
  async function verifyMfa(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post("/api/v1/auth/mfa/verify", {
        challenge_token: challenge,
        code,
      });
      await completeLogin(data);
    } catch (err) {
      setError(err?.response?.data?.detail || "Verification failed");
    } finally {
      setBusy(false);
    }
  }
  async function requestRecovery(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { data } = await api.post("/api/v1/auth/password/forgot", {
        email,
      });
      setMessage(data.message);
      setRecoveryMode("reset");
    } catch (err) {
      setError(err?.response?.data?.detail || "Recovery request failed");
    } finally {
      setBusy(false);
    }
  }
  async function resetPassword(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.post("/api/v1/auth/password/reset", {
        token: resetToken,
        new_password: newPassword,
      });
      setMessage("Password reset. Sign in with your new password.");
      setRecoveryMode("");
      setPassword("");
      setResetToken("");
      setNewPassword("");
    } catch (err) {
      setError(err?.response?.data?.detail || "Password reset failed");
    } finally {
      setBusy(false);
    }
  }
  const formHandler =
    recoveryMode === "forgot"
      ? requestRecovery
      : recoveryMode === "reset"
        ? resetPassword
        : challenge
          ? verifyMfa
          : submit;
  return (
    <main className="school-auth min-h-screen flex items-center justify-center bg-slate-50 p-4 text-black">
      {!globalThis.Capacitor?.isNativePlatform?.() && <style>{`
        .school-auth .login-input-group { min-width:0; box-sizing:border-box; }
        .school-auth .login-input-group:focus-within { border-color:#2563eb; outline:2px solid #2563eb; outline-offset:1px; box-shadow:none; }
        .school-auth .login-input-group input:is(:focus,:focus-visible) { outline:none!important; box-shadow:none!important; border:0!important; }
        .school-auth .login-input-group input { min-width:0; flex:1 1 0; }
        .school-auth .login-input-group button { flex-shrink:0; }
        .school-auth .login-input-group button:focus-visible { outline:2px solid #2563eb; outline-offset:2px; border-radius:4px; }
        @media (max-width: 767px) {
          .school-auth { box-sizing:border-box; min-height:100dvh; padding:calc(8px + env(safe-area-inset-top,0px)) max(10px,env(safe-area-inset-right,0px)) calc(8px + env(safe-area-inset-bottom,0px)) max(10px,env(safe-area-inset-left,0px)); }
          .school-auth .school-auth-card { min-width:0; max-width:440px; }
          .school-auth .school-auth-brand { display:flex; flex-direction:row; align-items:center; justify-content:center; gap:10px; padding:12px!important; }
          .school-auth .school-auth-brand > .mb-4 { margin:0; width:40px; height:40px; flex-shrink:0; }
          .school-auth .school-auth-brand h1 { font-size:clamp(22px,6vw,28px); line-height:1.2; }
          .school-auth .school-auth-brand h3,
          .school-auth .school-auth-brand p,
          .school-auth .school-auth-brand > .mt-5,
          .school-auth .school-auth-form > .mb-4:first-child { display:none; }
          .school-auth .school-auth-form { padding:16px!important; }
          .school-auth .school-auth-language { width:100%; min-height:44px; margin:0 0 10px; padding:6px 10px; }
          .school-auth .school-auth-form > p { margin:4px 0 12px; }
          .school-auth .school-auth-form > .mb-4 { margin-bottom:10px; }
          .school-auth .school-auth-form input { min-height:44px; font-size:16px; padding-block:8px; }
          .school-auth .school-auth-submit { min-height:44px; padding-block:8px; margin-top:4px; }
          .school-auth .school-auth-form > button:not(.school-auth-submit) { margin-top:4px; min-height:44px; }
          .school-auth .school-auth-form > .mt-5 { margin-top:8px; }
        }
        @media (max-width:767px) and (max-height:600px) {
          .school-auth .school-auth-brand { padding:8px!important; }
          .school-auth .school-auth-form { padding:10px 14px!important; }
          .school-auth .school-auth-form > p { margin-bottom:8px; }
          .school-auth .school-auth-form > .mt-5 { margin-top:4px; }
        }
      `}</style>}
      <div className="school-auth-card grid w-full max-w-212.5 grid-cols-1 overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm md:grid-cols-2">
        {/* Branding section */}
        <section className="school-auth-brand relative isolate flex flex-col justify-center overflow-hidden bg-violet-50 p-6 md:p-8">
          {/* Diagonal background design */}
          <div className="pointer-events-none absolute -right-24 -top-20 -z-10 h-105 w-52 rotate-45 bg-violet-200/50" />
          <div className="pointer-events-none absolute -right-36 -top-10 -z-10 h-112.5 w-52 rotate-45 bg-emerald-100/70" />
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-white shadow-sm">
            <GraduationCap size={28} className="text-orange-500" />
          </div>
          <h1 className="m-0 text-3xl font-bold tracking-tight text-black">
            GAINT <span className="text-orange-500">Academy</span>
          </h1>
          <h3 className="mt-3 text-base font-semibold leading-relaxed text-black">
            {t("Intelligent education.")}
            <br />
            {t("Connected campuses.")}
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-gray-600">
            {t("AI-powered unified education and campus management platform for schools, colleges and universities.")}
          </p>
          {/* Compact feature grid */}
          <div className="mt-5 grid grid-cols-2 gap-2">
            {features.map(({ icon: Icon, name, color }) => (
              <div
                key={name}
                className={`flex items-center gap-2 rounded-xl ${color} border border-white/80 px-3 py-3`}
              >
                <Icon
                  size={18}
                  strokeWidth={1.8}
                  className="shrink-0 text-black"
                />
                <span className="text-xs font-medium text-black">{t(name)}</span>
              </div>
            ))}
          </div>
          <div className="mt-5 flex items-center gap-2 text-xs text-gray-600">
            <ShieldCheck size={15} />
            {t("One platform. Every institution.")}
          </div>
        </section>
        {/* Login section */}
        <form
          onSubmit={formHandler}
          className="school-auth-form flex min-w-0 flex-col justify-center bg-white p-6 md:p-8"
        >
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50">
            <LockKeyhole size={22} className="text-orange-500" />
          </div>
          <select className="school-auth-language" aria-label={t("Language")} value={language} onChange={e=>{setLanguage(e.target.value);setLocalLanguage(getLanguage());}}><option value="en">English</option><option value="te">తెలుగు</option><option value="hi">हिन्दी</option></select>
          <h2 className="m-0 text-2xl font-bold tracking-tight text-black">
            {recoveryMode ? t("Recover access") : t("Welcome back")}
          </h2>
          <p className="mb-6 mt-1 text-xs text-gray-500">
            {recoveryMode
              ? t("Reset your institution password")
              : t("Sign in to your institution workspace")}
          </p>
          {/* Email field */}
          {recoveryMode !== "reset" && (
            <div className="mb-4">
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-xs font-semibold text-black"
              >
                {t("Email address")}
              </label>
              <div className="login-input-group flex items-center gap-2 rounded-lg border border-gray-200 px-3 focus-within:border-orange-400 focus-within:ring-2 focus-within:ring-orange-100">
                <Mail size={17} className="shrink-0 text-gray-500" />

                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t("Enter your email")}
                  autoComplete="username"
                  required
                  className="min-w-0 w-full border-0 bg-transparent py-3 text-sm text-black outline-none"
                />
              </div>
            </div>
          )}

          {challenge && (
            <div className="mb-4">
              <label
                htmlFor="mfa-code"
                className="mb-1.5 block text-xs font-semibold text-black"
              >
                {t("Verification code")}
              </label>
              <input
                id="mfa-code"
                value={code}
                onChange={(e) =>
                  setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                inputMode="numeric"
                pattern="[0-9]{6}"
                placeholder={t("Six-digit email code")}
                required
                className="w-full rounded-lg border border-gray-200 px-3 py-3 text-sm text-black outline-none"
              />
            </div>
          )}
          {/* Password field */}
          {!challenge && !recoveryMode && (
            <div className="mb-4">
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-semibold text-black"
              >
                {t("Password")}
              </label>
              <div className="login-input-group flex items-center gap-2 rounded-lg border border-gray-200 px-3 focus-within:border-orange-400 focus-within:ring-2 focus-within:ring-orange-100">
                <LockKeyhole size={17} className="shrink-0 text-gray-500" />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t("Enter your password")}
                  autoComplete="current-password"
                  required
                  className="min-w-0 w-full border-0 bg-transparent py-3 text-sm text-black outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? t("Hide password") : t("Show password")}
                  className="shrink-0 border-0 bg-transparent p-0 text-gray-500 hover:text-black"
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>
          )}
          {recoveryMode === "reset" && (
            <>
              <label
                htmlFor="reset-token"
                className="mb-1.5 block text-xs font-semibold text-black"
              >
                {t("Recovery token")}
              </label>
              <input
                id="reset-token"
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                required
                className="mb-4 w-full rounded-lg border border-gray-200 px-3 py-3 text-sm"
              />
              <label
                htmlFor="new-password"
                className="mb-1.5 block text-xs font-semibold text-black"
              >
                {t("New password")}
              </label>
              <input
                id="new-password"
                type="password"
                minLength={12}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                className="mb-4 w-full rounded-lg border border-gray-200 px-3 py-3 text-sm"
              />
            </>
          )}
          {/* Error message */}
          {error && (
            <div
              role="alert"
              className="mb-3 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-600"
            >
              {t(error)}
            </div>
          )}
          {message && (
            <div
              role="status"
              className="mb-3 rounded-lg border border-green-100 bg-green-50 px-3 py-2 text-xs text-green-700"
            >
              {t(message)}
            </div>
          )}
          {/* Sign-in button */}
          <button
            type="submit"
            disabled={busy}
            className="school-auth-submit mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-black px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy
              ? t("Please wait...")
              : recoveryMode === "forgot"
                ? t("Send recovery email")
                : recoveryMode === "reset"
                  ? t("Reset password")
                  : challenge
                    ? t("Verify code")
                    : t("Sign in")}

            {!busy && <ArrowRight size={17} />}
          </button>

          {challenge && (
            <button
              type="button"
              onClick={() => {
                setChallenge("");
                setCode("");
              }}
              className="mt-3 border-0 bg-transparent text-xs font-semibold text-gray-600"
            >
              {t("Back to sign in")}
            </button>
          )}
          {!challenge && !recoveryMode && (
            <button
              type="button"
              onClick={() => {
                setRecoveryMode("forgot");
                setError("");
                setMessage("");
              }}
              className="mt-3 border-0 bg-transparent text-xs font-semibold text-gray-600"
            >
              {t("Forgot password?")}
            </button>
          )}
          {recoveryMode && (
            <button
              type="button"
              onClick={() => {
                setRecoveryMode("");
                setError("");
              }}
              className="mt-3 border-0 bg-transparent text-xs font-semibold text-gray-600"
            >
              {t("Back to sign in")}
            </button>
          )}

          <div className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-gray-500">
            <ShieldCheck size={14} />
            {t("Secure institution access")}
          </div>
        </form>
      </div>
    </main>
  );
}
