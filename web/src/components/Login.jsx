import {t,getLanguage,setLanguage} from "../i18n.js";
import React, { useEffect, useState } from "react";
import {
  GraduationCap,
  BookOpen,
  School,
  Landmark,
  Building2,
  Wallet,
  Brain,
  ShieldCheck,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";
import { api } from "../api";
import { session } from "../session.js";
import InstitutionSelector from "./InstitutionSelector.jsx";
const institutions = [
  {name:"School", icon:School, color:"text-amber-700 bg-amber-50"},
  {name:"University", icon:Landmark, color:"text-indigo-700 bg-indigo-50"},
  {name:"College", icon:Building2, color:"text-violet-700 bg-violet-50"},
];
const features = [
  { icon: BookOpen, name: "Academics", color: "bg-blue-50" },
  { icon: School, name: "Campus", color: "bg-violet-50" },
  { icon: Wallet, name: "Finance", color: "bg-green-50" },
  { icon: GraduationCap, name: "Learning", color: "bg-orange-50" },
  { icon: Brain, name: "AI Tools", color: "bg-pink-50" },
  { icon: ShieldCheck, name: "Safety", color: "bg-cyan-50" },
];

export default function Login({ onLogin }) {
  const [institutionType, setInstitutionType] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get("institution");
    return ["school", "college", "university"].includes(requested)
      ? requested
      : params.get("token")
        ? "school"
        : "";
  });
  const [institution,setInstitution]=useState("");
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
  // The native Capacitor webview keeps the roomier mobile layout; the mobile web page uses a compact one.
  const native = Boolean(globalThis.Capacitor?.isNativePlatform?.());
  const selectInstitution = (type) => {
    const url = new URL(window.location.href);
    url.searchParams.set("institution", type);
    window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    setInstitutionType(type);
  };
  const clearInstitution = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("institution");
    window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    setInstitutionType("");
  };
  const pick = (nativeCls, webCls) => (native ? nativeCls : webCls);
  const phoneText = "max-phone:text-[#2d2d2d] max-phone:os-dark:text-[#f5f5f5]";
  const labelCls = `mb-1.5 block text-xs font-semibold text-black max-phone:text-[15px] ${phoneText}`;
  const fieldCls = `mb-4 ${pick("", "max-md:mb-2.5")}`;
  const inputPhone = `${phoneText} max-phone:placeholder:text-[#62564f] max-phone:os-dark:bg-transparent max-phone:os-dark:placeholder:text-[#d0c3ba] ${pick("max-phone:min-h-12 max-phone:focus-visible:outline-offset-3!", "max-md:min-h-11 max-md:py-2")}`;
  const groupCls = `flex min-w-0 items-center gap-2 rounded-lg border border-gray-200 px-3 ${pick("focus-within:border-orange-400 focus-within:ring-2 focus-within:ring-orange-100", "focus-within:border-[#2563eb] focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-[#2563eb]")}`;
  const groupInputCls = `min-w-0 w-full flex-1 border-0 bg-transparent py-3 text-black outline-none ${pick("", "focus:outline-none! focus-visible:outline-none!")} ${inputPhone}`;
  const plainInputCls = `w-full rounded-lg border border-gray-200 px-3 py-3 text-black outline-none ${inputPhone}`;
  const linkBtnCls = `mt-3 border-0 bg-transparent text-gray-600 max-phone:min-h-11 max-phone:text-[15px]! ${pick("", "max-md:mt-1")}`;
  if (!institutionType && !native) {
    return <InstitutionSelector onSelect={selectInstitution} />;
  }
  if (!native && !institution && !recoveryMode && !new URLSearchParams(window.location.search).has("token")) return (
    <main className="relative isolate flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-[#f8f7ff] px-4 py-6 text-slate-900">
      <div aria-hidden="true" className="pointer-events-none absolute -top-40 -left-32 -z-10 size-96 rounded-full bg-violet-200/50 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-32 bg-linear-to-t from-violet-100 to-transparent" />
      <div className="w-full max-w-5xl text-center">
        <GraduationCap aria-hidden="true" className="mx-auto size-14 text-indigo-800 sm:size-20" strokeWidth={1.6}/>
        <p className="mt-2 text-3xl font-bold tracking-tight text-indigo-950 sm:text-5xl">GAINT <span className="text-orange-600">Academy</span></p>
        <h1 className="mt-5 text-xl font-bold sm:mt-8 sm:text-3xl">{t("Welcome to GAINT Academy")}</h1>
        <p className="mt-2 text-sm text-slate-600 sm:text-lg">{t("Select your institution type to log in")}</p>
        <div className="mt-5 grid grid-cols-1 gap-3 sm:mt-9 sm:grid-cols-3 sm:gap-5">
          {institutions.map(({name,icon:Icon,color})=>(
            <button key={name} type="button" onClick={()=>setInstitution(name)} aria-label={t(name)+" "+t("Login")} className="group flex w-full items-center gap-4 rounded-2xl border border-violet-100 bg-white p-4 text-left shadow-sm transition hover:border-violet-400 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet-600 sm:flex-col sm:gap-5 sm:p-8 sm:text-center">
              <span className={`flex size-14 shrink-0 items-center justify-center rounded-2xl sm:size-28 ${color}`}><Icon aria-hidden="true" className="size-9 sm:size-16" strokeWidth={1.5}/></span>
              <span className="flex-1 text-lg font-semibold text-slate-900 sm:text-2xl">{t(name)}</span>
              <span className="flex items-center gap-2 rounded-full bg-violet-100 px-4 py-2 text-sm font-semibold text-violet-800 group-hover:bg-violet-200 sm:px-8">{t("Login")} <ArrowRight size={17}/></span>
            </button>
          ))}
        </div>
        <footer className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-500 sm:mt-12 sm:text-sm"><ShieldCheck size={16}/>{t("Secure institution access")} · {t("One platform. Every institution.")}</footer>
      </div>
    </main>
  );
  return (
    <main className={`flex min-h-screen items-center justify-center bg-slate-50 p-4 text-black max-phone:min-h-dvh max-phone:bg-[#fff8f3] ${phoneText} max-phone:os-dark:bg-[#121212] ${pick("max-phone:px-4 max-phone:pt-[calc(20px+env(safe-area-inset-top,0px))] max-phone:pb-[calc(20px+env(safe-area-inset-bottom,0px))]", "max-md:min-h-dvh max-md:pt-[calc(8px+env(safe-area-inset-top,0px))] max-md:pr-[max(10px,env(safe-area-inset-right,0px))] max-md:pb-[calc(8px+env(safe-area-inset-bottom,0px))] max-md:pl-[max(10px,env(safe-area-inset-left,0px))]")}`}>
      <div className={`grid w-full max-w-212.5 grid-cols-1 overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm md:grid-cols-2 max-md:min-w-0 max-phone:max-w-110 max-phone:rounded-3xl max-phone:border-[#e9d9ce] max-phone:shadow-[0_5px_20px_#57351d0d] max-phone:os-dark:border-[#49413c] max-phone:os-dark:bg-[#1e1e1e] max-phone:os-dark:shadow-none ${pick("", "max-md:max-w-110")}`}>
        {/* Branding section */}
        <section className={`relative isolate flex flex-col justify-center overflow-hidden bg-violet-50 p-6 md:p-8 max-phone:bg-transparent max-phone:bg-[linear-gradient(140deg,#fff0e6,#fff8f3_65%,#fff1bb)] max-phone:text-[#2d2d2d] max-phone:os-dark:bg-[linear-gradient(145deg,#32251e,#251f1b)] ${pick("max-phone:px-5.5 max-phone:pt-6.5 max-phone:pb-5 max-xs:px-4 max-xs:pt-5 max-xs:pb-4", "max-md:flex-row max-md:items-center max-md:justify-center max-md:gap-2.5 max-md:p-3 max-md:[@media(max-height:600px)]:p-2")}`}>
          {/* Diagonal background design */}
          <div className="pointer-events-none absolute -right-24 -top-20 -z-10 h-105 w-52 rotate-45 bg-violet-200/50" />
          <div className="pointer-events-none absolute -right-36 -top-10 -z-10 h-112.5 w-52 rotate-45 bg-emerald-100/70" />
          <div className={`mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-white shadow-sm ${pick("", "max-md:m-0 max-md:size-10 max-md:shrink-0")}`}>
            <GraduationCap size={28} className="text-orange-500" />
          </div>
          <h1 className={`m-0 text-3xl font-bold tracking-tight text-black ${phoneText} ${pick("max-phone:text-[clamp(24px,7vw,32px)]", "max-md:text-[clamp(22px,6vw,28px)] max-md:leading-[1.2]")}`}>
            GAINT <span className="text-[#c2410c] max-phone:text-[#a83c12] max-phone:os-dark:text-[#ffab85]">Academy</span>
          </h1>
          <h3 className={`mt-3 text-base font-semibold leading-relaxed text-black max-phone:text-[#46392f] max-phone:os-dark:text-[#f5f5f5] ${pick("", "max-md:hidden")}`}>
            {t("Intelligent education.")}
            <br />
            {t("Connected campuses.")}
          </h3>
          <p className={`mt-2 text-xs leading-relaxed text-gray-600 max-phone:text-[#46392f] max-phone:os-dark:text-[#f5f5f5] ${pick("", "max-md:hidden")}`}>
            {t("AI-powered unified education and campus management platform for schools, colleges and universities.")}
          </p>
          {/* Compact feature grid */}
          <div className={`mt-5 grid grid-cols-2 gap-2 ${pick("", "max-md:hidden")}`}>
            {features.map(({ icon: Icon, name, color }) => (
              <div
                key={name}
                className={`flex items-center gap-2 rounded-xl ${color} border border-white/80 px-3 py-3 max-phone:min-h-12 max-phone:rounded-[14px] max-phone:os-dark:border-[#594337] max-phone:os-dark:bg-[#413126]`}
              >
                <Icon
                  size={18}
                  strokeWidth={1.8}
                  className="shrink-0 text-black max-phone:os-dark:text-[#f5f5f5]"
                />
                <span className="text-xs font-medium text-black max-phone:os-dark:text-[#f5f5f5]">{t(name)}</span>
              </div>
            ))}
          </div>
          <div className={`mt-5 flex items-center gap-2 text-xs text-gray-600 ${pick("", "max-md:hidden")}`}>
            <ShieldCheck size={15} />
            {t("One platform. Every institution.")}
          </div>
        </section>
        {/* Login section */}
        <form
          onSubmit={formHandler}
          className={`flex min-w-0 flex-col justify-center bg-white p-6 md:p-8 ${phoneText} max-phone:os-dark:bg-[#1e1e1e] ${pick("max-phone:px-5.5 max-phone:pt-6 max-phone:pb-7 max-xs:px-4 max-xs:pt-5 max-xs:pb-6", "max-md:p-4 max-md:[@media(max-height:600px)]:px-3.5 max-md:[@media(max-height:600px)]:py-2.5")}`}
        >
          {!native && !recoveryMode && !challenge && (
            <button
              type="button"
              onClick={clearInstitution}
              className="mb-5 flex w-fit items-center gap-1.5 border-0 bg-transparent p-0 text-sm font-semibold text-violet-700 hover:text-violet-900 max-md:mb-3"
            >
              <ArrowLeft size={17} /> Change institution
            </button>
          )}
          <div className={`mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 ${pick("", "max-md:hidden")}`}>
            <LockKeyhole size={22} className="text-orange-500" />
          </div>
          <select className={`max-phone:rounded-[14px] max-phone:border max-phone:border-[#e9d9ce] max-phone:bg-white max-phone:text-base ${phoneText} max-phone:focus-visible:outline-offset-3! max-phone:os-dark:border-[#49413c] max-phone:os-dark:bg-[#1e1e1e] ${pick("max-phone:mb-4.5 max-phone:min-h-12 max-phone:w-full max-phone:px-3 max-phone:py-2.5", "max-md:mb-2.5 max-md:min-h-11 max-md:w-full max-md:px-2.5 max-md:py-1.5")}`} aria-label={t("Language")} value={language} onChange={e=>{setLanguage(e.target.value);setLocalLanguage(getLanguage());}}><option value="en">English</option><option value="te">తెలుగు</option><option value="hi">हिन्दी</option></select>
          <h2 className={`m-0 text-2xl font-bold tracking-tight text-black max-phone:text-[26px] ${phoneText}`}>
            {recoveryMode ? t("Recover access") : t("Welcome back")}
          </h2>
          <p className={`mb-6 mt-1 text-xs text-gray-500 max-phone:text-[15px] ${phoneText} ${pick("", "max-md:mb-3 max-md:mt-1 max-md:[@media(max-height:600px)]:mb-2")}`}>
            {recoveryMode
              ? t("Reset your institution password")
              : t("Sign in to your institution workspace")}
          </p>
          {!native && institution && !challenge && !recoveryMode && <button type="button" onClick={()=>{setInstitution("");setPassword("");setError("");}} className="mb-3 self-start rounded-lg bg-violet-50 px-3 py-2 text-sm font-medium text-violet-800">{t(institution)} · {t("Change institution")}</button>}
          {/* Email field */}
          {recoveryMode !== "reset" && (
            <div className={fieldCls}>
              <label
                htmlFor="login-email"
                className={labelCls}
              >
                {t("Email address")}
              </label>
              <div className={groupCls}>
                <Mail size={17} className="shrink-0 text-gray-500" />

                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t("Enter your email")}
                  autoComplete="username"
                  required
                  className={groupInputCls}
                />
              </div>
            </div>
          )}

          {challenge && (
            <div className={fieldCls}>
              <label
                htmlFor="mfa-code"
                className={labelCls}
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
                className={plainInputCls}
              />
            </div>
          )}
          {/* Password field */}
          {!challenge && !recoveryMode && (
            <div className={fieldCls}>
              <label
                htmlFor="login-password"
                className={labelCls}
              >
                {t("Password")}
              </label>
              <div className={groupCls}>
                <LockKeyhole size={17} className="shrink-0 text-gray-500" />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t("Enter your password")}
                  autoComplete="current-password"
                  required
                  className={groupInputCls}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? t("Hide password") : t("Show password")}
                  className={`shrink-0 border-0 bg-transparent p-0 text-gray-500 hover:text-black max-phone:min-h-11 max-phone:text-[15px]! ${pick("", "focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563eb]")}`}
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
                className={labelCls}
              >
                {t("Recovery token")}
              </label>
              <input
                id="reset-token"
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                required
                className={`${fieldCls} ${plainInputCls}`}
              />
              <label
                htmlFor="new-password"
                className={labelCls}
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
                className={`${fieldCls} ${plainInputCls}`}
              />
            </>
          )}
          {/* Error message */}
          {error && (
            <div
              role="alert"
              className="mb-3 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-600 max-phone:text-sm max-phone:leading-normal max-phone:text-[#991b1b] wrap-break-word"
            >
              {t(error)}
            </div>
          )}
          {message && (
            <div
              role="status"
              className="mb-3 rounded-lg border border-green-100 bg-green-50 px-3 py-2 text-xs text-green-700 max-phone:text-sm max-phone:leading-normal max-phone:text-[#166534] wrap-break-word"
            >
              {t(message)}
            </div>
          )}
          {/* Sign-in button */}
          <button
            type="submit"
            disabled={busy}
            className={`mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-black px-4 py-3 text-white transition-colors hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60 max-phone:bg-[#ff7a45] max-phone:text-[#2d2d2d] max-phone:shadow-[0_4px_12px_#ff7a4538] max-phone:enabled:hover:bg-[#ff925f] ${pick("max-phone:min-h-13", "max-md:mt-1 max-md:min-h-11 max-md:py-2")}`}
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
              className={linkBtnCls}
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
              className={linkBtnCls}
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
              className={linkBtnCls}
            >
              {t("Back to sign in")}
            </button>
          )}

          <div className={`mt-5 flex items-center justify-center gap-1.5 text-[11px] text-gray-500 ${pick("", "max-md:mt-2 max-md:[@media(max-height:600px)]:mt-1")}`}>
            <ShieldCheck size={14} />
            {t("Secure institution access")}
          </div>
        </form>
      </div>
    </main>
  );
}
