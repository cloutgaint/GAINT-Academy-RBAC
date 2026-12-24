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
  ArrowLeft,
  Languages,
} from "lucide-react";
import { api } from "../api";
import { session } from "../session.js";
import InstitutionSelector from "./InstitutionSelector.jsx";
import { universityPalette } from "../universityTheme.js";
const editionDesign = {
  school: {title:"School Edition", headline:"Learn, play and grow together.", description:"A connected space for students, teachers and families.", panel:"bg-linear-to-br from-blue-50 via-sky-100 to-emerald-100", accent:"text-emerald-700", button:"bg-emerald-700 hover:bg-emerald-800", frame:"bg-sky-50", focus:"focus-within:border-emerald-600 focus-within:ring-emerald-600", highlights:["Academics","Learning","Safety"]},
  college: {title:"College Edition", headline:"Build skills. Shape your future.", description:"Connect with classmates, faculty and opportunities.", panel:"bg-linear-to-br from-violet-100 via-indigo-50 to-teal-100", accent:"text-violet-700", button:"bg-violet-700 hover:bg-violet-800", frame:"bg-violet-50", focus:"focus-within:border-violet-600 focus-within:ring-violet-600", highlights:["Academics","Campus","AI Tools"]},
  university: {title:"University Edition", headline:"Discover knowledge. Create impact.", description:"A connected academic and research community.", panel:"bg-linear-to-br from-(--u-soft) to-(--u-bg)", accent:"text-(--u-accent)", button:"bg-(--u-primary) hover:bg-(--u-primary-hover)", frame:`${universityPalette} bg-(--u-bg)`, focus:"focus-within:border-(--u-focus) focus-within:ring-(--u-focus)", highlights:["Academics","Learning","Campus"]},
};
function LoginIllustration({edition}) {
  const school=edition==="school", college=edition==="college";
  const palette=school?["#d8f1ff","#8bd4a4","#f7bd55"]:college?["#e8ddff","#b6a4ee","#19a99b"]:["var(--u-soft)","var(--u-highlight)","var(--u-primary)"];
  const person=(x,y,shirt,skin="#bd815d",pose=false)=><g transform={`translate(${x} ${y})`}><path d="M-13 42 -18 78 M13 42 19 78" stroke="#34466b" strokeWidth="9" strokeLinecap="round"/><rect x="-22" y="0" width="44" height="48" rx="15" fill={shirt}/><path d={pose?"M-17 9 -39 -9 M17 9 39 -12":"M-17 10 -31 34 M17 10 31 34"} stroke={skin} strokeWidth="8" strokeLinecap="round"/><circle cy="-19" r="17" fill={skin}/><path d="M-17 -19a17 17 0 0 1 34 0l-8-9-26 9" fill="#26354d"/><path d="M-24 79h12m25 0h12" stroke="#26354d" strokeWidth="7" strokeLinecap="round"/></g>;
  return <svg viewBox="0 0 420 260" aria-hidden="true" className="mt-4 w-full max-w-md self-center max-md:hidden">
    <rect x="4" y="4" width="412" height="252" rx="28" fill={palette[0]}/>
    {school?<><circle cx="350" cy="43" r="23" fill="#ffdb79"/><path d="M4 176Q90 130 200 178T416 165V228Q416 256 388 256H32Q4 256 4 228Z" fill={palette[1]}/><g fill="#56aa79"><circle cx="52" cy="104" r="32"/><circle cx="375" cy="108" r="34"/></g><path d="M52 105v72m323-69v69" stroke="#87654e" strokeWidth="9"/><path d="M142 112h130v66H142z" fill="#fff2ce"/><path d="m130 112 77-57 77 57" fill="#e9a56c"/><rect x="193" y="137" width="27" height="41" rx="4" fill="#6985ad"/>{person(105,151,"#f3b647","#b97b55",true)}{person(215,144,"#438bc5","#e3ab80",true)}{person(310,153,"#e77c86","#9a6249")}<circle cx="266" cy="226" r="13" fill="#fff" stroke="#52637d" strokeWidth="3"/></>:<><rect x="32" y="35" width="356" height="132" rx="12" fill="#fff" opacity=".7"/>{college?<><rect x="65" y="60" width="94" height="62" rx="5" fill={palette[1]}/><path d="M82 105l20-24 15 12 24-22" fill="none" stroke="#fff" strokeWidth="5"/><rect x="260" y="62" width="90" height="10" rx="5" fill={palette[2]}/><rect x="260" y="82" width="64" height="8" rx="4" fill={palette[1]}/></>:<><path d="m210 34 110 48H100z" fill={palette[2]}/><path d="M115 86h190v12H115zM105 148h210v10H105z" fill={palette[1]}/>{[125,170,215,260].map(x=><rect key={x} x={x} y="98" width="22" height="50" rx="3" fill={palette[2]}/>)}</>}{person(98,146,palette[2])}{person(322,146,college?"#7757c7":"#394e88","#dba17b")}<rect x="135" y="174" width="150" height="12" rx="5" fill="#53617c"/><path d="M150 186v45m120-45v45" stroke="#53617c" strokeWidth="8"/><rect x="182" y="135" width="57" height="38" rx="4" fill="#34466b"/><path d="M176 174h69" stroke="#34466b" strokeWidth="5"/></>}
  </svg>;
}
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
        ...(!native ? { institution_type: institutionType } : {}),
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
        ...(!native ? { institution_type: institutionType } : {}),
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
    setEmail("");
    setPassword("");
    setError("");
    setMessage("");
    setShowPassword(false);
  };
  const design = editionDesign[institutionType] || editionDesign.school;
  const pick = (nativeCls, webCls) => (native ? nativeCls : webCls);
  const phoneText = "max-phone:text-[#2d2d2d] max-phone:os-dark:text-[#f5f5f5]";
  const labelCls = `mb-1.5 block text-xs font-semibold text-black max-phone:text-[15px] ${phoneText}`;
  const fieldCls = `mb-4 ${pick("", "max-md:mb-2.5")}`;
  const inputPhone = `${phoneText} max-phone:placeholder:text-[#62564f] max-phone:os-dark:bg-transparent max-phone:os-dark:placeholder:text-[#d0c3ba] ${pick("max-phone:min-h-12 max-phone:focus-visible:outline-offset-3!", "max-md:min-h-11 max-md:py-2")}`;
  const groupCls = `flex min-w-0 items-center gap-2 rounded-lg border border-gray-200 px-3 ${pick("focus-within:border-orange-400 focus-within:ring-2 focus-within:ring-orange-100", `focus-within:ring-1 ${design.focus}`)}`;
  const groupInputCls = `min-w-0 w-full flex-1 border-0 bg-transparent py-3 text-black outline-none ${pick("", "focus:outline-none! focus-visible:outline-none! focus:ring-0! focus-visible:ring-0! shadow-none! border-0!")} ${inputPhone}`;
  const plainInputCls = `w-full rounded-lg border border-gray-200 px-3 py-3 text-black outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 ${inputPhone}`;
  const linkBtnCls = `mt-3 border-0 bg-transparent text-gray-600 max-phone:min-h-11 max-phone:text-[15px]! ${pick("", "max-md:mt-1")}`;
  if (!institutionType && !native) {
    return <InstitutionSelector onSelect={selectInstitution} />;
  }
  return (
    <main className={`flex min-h-screen items-center justify-center ${native ? "bg-slate-50" : design.frame} p-4 text-black max-phone:min-h-dvh ${!native && institutionType === "university" ? "max-phone:bg-(--u-bg)" : "max-phone:bg-[#fff8f3]"} ${phoneText} max-phone:os-dark:bg-[#121212] ${pick("max-phone:px-4 max-phone:pt-[calc(20px+env(safe-area-inset-top,0px))] max-phone:pb-[calc(20px+env(safe-area-inset-bottom,0px))]", "max-md:min-h-dvh max-md:pt-[calc(8px+env(safe-area-inset-top,0px))] max-md:pr-[max(10px,env(safe-area-inset-right,0px))] max-md:pb-[calc(8px+env(safe-area-inset-bottom,0px))] max-md:pl-[max(10px,env(safe-area-inset-left,0px))]")}`}>
      <div className={`grid w-full ${native ? "max-w-212.5" : "max-w-5xl"} grid-cols-1 overflow-hidden rounded-3xl border border-gray-200 bg-white ${native ? "shadow-sm" : "shadow-xl shadow-slate-900/8"} md:grid-cols-2 max-md:min-w-0 max-phone:max-w-110 max-phone:rounded-3xl max-phone:border-[#e9d9ce] max-phone:shadow-[0_5px_20px_#57351d0d] max-phone:os-dark:border-[#49413c] max-phone:os-dark:bg-[#1e1e1e] max-phone:os-dark:shadow-none ${pick("", "max-md:max-w-110")}`}>
        {!native ? <section className={`flex min-w-0 flex-col justify-center p-4 md:p-10 lg:p-12 ${design.panel} os-dark:bg-slate-900`}>
          <div className="flex min-w-0 items-center gap-3"><img src={import.meta.env.BASE_URL + "gaint-academy-logo.svg"} alt="" width="56" height="56" className="size-14 shrink-0 object-contain"/><div className="min-w-0 wrap-anywhere"><h1 className="text-2xl font-bold text-slate-900 os-dark:text-white">GAINT <span className="text-orange-600">Academy</span></h1><p className={`text-sm font-semibold ${design.accent} os-dark:text-slate-200`}>{t(design.title)}</p></div></div>
          <h2 className="mt-8 hidden text-4xl leading-tight font-bold tracking-tight text-slate-900 md:block os-dark:text-white">{t(design.headline)}</h2>
          <p className="mt-3 hidden text-base leading-relaxed text-slate-600 md:block os-dark:text-slate-300">{t(design.description)}</p>
          <LoginIllustration edition={institutionType}/>
          <div className="mt-5 hidden flex-wrap gap-2 md:flex">{design.highlights.map(name=><span key={name} className="rounded-full border border-slate-200 bg-white/80 px-3 py-1.5 text-xs font-semibold text-slate-700">{t(name)}</span>)}</div>
        </section> : <>        {/* Branding section */}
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
</>}
        {/* Login section */}
        <form
          onSubmit={formHandler}
          className={`flex min-w-0 flex-col justify-center bg-white p-6 ${native ? "md:p-8" : "md:p-10 lg:p-12"} ${phoneText} max-phone:os-dark:bg-[#1e1e1e] ${pick("max-phone:px-5.5 max-phone:pt-6 max-phone:pb-7 max-xs:px-4 max-xs:pt-5 max-xs:pb-6", "max-md:p-4 max-md:[@media(max-height:600px)]:px-3.5 max-md:[@media(max-height:600px)]:py-2.5")}`}
        >
          {!native && !recoveryMode && !challenge && (
            <button
              type="button"
              disabled={busy}
              onClick={clearInstitution}
              className="mb-4 inline-flex min-h-10 w-fit max-w-full flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 max-md:mb-2 os-dark:border-slate-600 os-dark:bg-slate-800 os-dark:text-blue-300"
            >
              <ArrowLeft size={17} aria-hidden="true" /> {t("Back to home")}
            </button>
          )}
          <div className={`mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 ${pick("", "max-md:hidden")}`}>
            <LockKeyhole size={22} className="text-orange-500" />
          </div>
          {native ? (
          <select className={`max-phone:rounded-[14px] max-phone:border max-phone:border-[#e9d9ce] max-phone:bg-white max-phone:text-base ${phoneText} max-phone:focus-visible:outline-offset-3! max-phone:os-dark:border-[#49413c] max-phone:os-dark:bg-[#1e1e1e] ${pick("max-phone:mb-4.5 max-phone:min-h-12 max-phone:w-full max-phone:px-3 max-phone:py-2.5", "max-md:mb-2.5 max-md:min-h-11 max-md:w-full max-md:px-2.5 max-md:py-1.5")}`} aria-label={t("Language")} value={language} onChange={e=>{setLanguage(e.target.value);setLocalLanguage(getLanguage());}}><option value="en">English</option><option value="te">తెలుగు</option><option value="hi">हिन्दी</option></select>
          ) : (
            <div className="mb-4 flex flex-wrap items-center justify-end gap-2 max-md:mb-2">
              <Languages size={16} aria-hidden="true" className="text-slate-500"/>
              <div role="group" aria-label={t("Language")} className="inline-flex max-w-full min-w-0 flex-wrap gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 os-dark:border-slate-600 os-dark:bg-slate-800">
                {[["en","English"],["te","తెలుగు"],["hi","हिन्दी"]].map(([value,label]) => (
                  <button key={value} type="button" aria-pressed={language===value}
                    onClick={()=>{setLanguage(value);setLocalLanguage(getLanguage());}}
                    className={`min-h-9 rounded-md px-2.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${language===value?"bg-blue-700 text-white!":"text-slate-700 hover:bg-slate-200 os-dark:text-slate-200 os-dark:hover:bg-slate-700"}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
          <h2 className={`m-0 ${native ? "text-2xl" : "text-3xl"} font-bold tracking-tight text-black max-phone:text-[26px] ${phoneText}`}>
            {recoveryMode ? t("Recover access") : t("Welcome back")}
          </h2>
          <p className={`mb-6 mt-1 ${native ? "text-xs" : "text-sm"} text-gray-500 max-phone:text-[15px] ${phoneText} ${pick("", "max-md:mb-3 max-md:mt-1 max-md:[@media(max-height:600px)]:mb-2")}`}>
            {recoveryMode
              ? t("Reset your institution password")
              : t("Sign in to your institution workspace")}
          </p>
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
            className={`mt-2 flex w-full min-w-0 flex-wrap items-center justify-center gap-2 rounded-full ${native ? "bg-black hover:bg-gray-800" : design.button} px-4 py-3 text-white transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${native ? "max-phone:bg-[#ff7a45] max-phone:text-[#2d2d2d] max-phone:shadow-[0_4px_12px_#ff7a4538] max-phone:enabled:hover:bg-[#ff925f]" : ""} ${pick("max-phone:min-h-13", "max-md:mt-1 max-md:min-h-11 max-md:py-2")}`}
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

          <div className={`mt-5 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-gray-500 ${pick("", "max-md:mt-2 max-md:[@media(max-height:600px)]:mt-1")}`}>
            <ShieldCheck size={14} />
            {t("Secure institution access")}
          </div>
        </form>
      </div>
    </main>
  );
}
