import React from "react";
import { ArrowUpRight, Check } from "lucide-react";
import academyLogo from "../../../mobile/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.webp";

function SchoolCampus() {
  return <svg viewBox="0 0 360 205" role="img" aria-label="School campus illustration" className="h-full w-full">
    <defs><linearGradient id="school-wall" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#fff3d7"/><stop offset="1" stopColor="#ffd38a"/></linearGradient><linearGradient id="school-roof" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#f97316"/><stop offset="1" stopColor="#c2410c"/></linearGradient><filter id="school-shadow"><feDropShadow dx="0" dy="8" stdDeviation="7" floodColor="#9a3412" floodOpacity=".18"/></filter></defs>
    <ellipse cx="180" cy="185" rx="145" ry="11" fill="#fdba74" opacity=".28"/><g filter="url(#school-shadow)"><path d="M70 91h220v89H70z" fill="url(#school-wall)"/><path d="M57 92 180 26l123 66-8 15H65z" fill="url(#school-roof)"/><path d="m180 43 84 47H96z" fill="#fb923c"/><path d="M133 81h94v99h-94z" fill="#ffe8bc"/><path d="M166 136h28v44h-28z" fill="#7c3f27"/><circle cx="180" cy="104" r="20" fill="#fff"/><circle cx="180" cy="104" r="15" fill="#ffedd5"/><path d="M180 95v10l7 4" fill="none" stroke="#c2410c" strokeLinecap="round" strokeWidth="3"/><g fill="#60a5fa"><path d="M86 119h24v24H86zm0 32h24v24H86zm164-32h24v24h-24zm0 32h24v24h-24z"/></g><path d="M177 26V8h5v18" fill="#7c2d12"/><path d="M182 9h33l-7 10 7 10h-33z" fill="#ef4444"/></g>
    <g><circle cx="44" cy="158" r="25" fill="#4ade80"/><circle cx="316" cy="158" r="25" fill="#4ade80"/><path d="M40 151h8v35h-8zm268 0h8v35h-8z" fill="#15803d"/></g><path d="M27 181h306" stroke="#65a30d" strokeLinecap="round" strokeWidth="9"/>
  </svg>;
}

function CollegeCampus() {
  return <svg viewBox="0 0 360 205" role="img" aria-label="College campus illustration" className="h-full w-full">
    <defs><linearGradient id="college-wall" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#f5f3ff"/><stop offset="1" stopColor="#ddd6fe"/></linearGradient><linearGradient id="college-roof" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#8b5cf6"/><stop offset="1" stopColor="#5b21b6"/></linearGradient><filter id="college-shadow"><feDropShadow dx="0" dy="8" stdDeviation="7" floodColor="#4c1d95" floodOpacity=".2"/></filter></defs>
    <ellipse cx="180" cy="184" rx="150" ry="11" fill="#a78bfa" opacity=".25"/><g filter="url(#college-shadow)"><path d="M50 87h260v92H50z" fill="url(#college-wall)"/><path d="M83 63h194v116H83z" fill="#ede9fe"/><path d="m180 21 121 50v17H59V71z" fill="url(#college-roof)"/><path d="m180 36 82 35H98z" fill="#a78bfa"/><path d="M102 100h18v79h-18zm45 0h18v79h-18zm48 0h18v79h-18zm45 0h18v79h-18z" fill="#fff"/><path d="M163 130h34v49h-34z" fill="#4c1d95"/><path d="M85 91h190v12H85zm-12 83h214v10H73z" fill="#7c3aed"/><text x="180" y="83" textAnchor="middle" fill="#fff" fontSize="17" fontWeight="800">COLLEGE</text><g fill="#8b5cf6"><path d="M61 111h24v24H61zm0 32h24v24H61zm214-32h24v24h-24zm0 32h24v24h-24z"/></g></g>
    <g fill="#34d399"><circle cx="40" cy="160" r="23"/><circle cx="320" cy="160" r="23"/></g><path d="M24 181h312" stroke="#6d28d9" strokeLinecap="round" strokeWidth="8" opacity=".55"/>
  </svg>;
}

function UniversityCampus() {
  return <svg viewBox="0 0 360 205" role="img" aria-label="University campus illustration" className="h-full w-full">
    <defs><linearGradient id="university-wall" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#ecfeff"/><stop offset="1" stopColor="#bae6fd"/></linearGradient><linearGradient id="university-roof" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#0d9488"/><stop offset="1" stopColor="#0369a1"/></linearGradient><filter id="university-shadow"><feDropShadow dx="0" dy="8" stdDeviation="7" floodColor="#155e75" floodOpacity=".2"/></filter></defs>
    <ellipse cx="180" cy="185" rx="148" ry="11" fill="#22d3ee" opacity=".24"/><g filter="url(#university-shadow)"><path d="m180 18 139 57H41z" fill="url(#university-roof)"/><path d="m180 34 94 39H86z" fill="#2dd4bf"/><path d="M62 78h236v18H62zm13 79h210v21H75z" fill="#0891b2"/><path d="M79 96h202v61H79z" fill="url(#university-wall)"/><g fill="#fff"><path d="M91 96h24v61H91zm52 0h24v61h-24zm50 0h24v61h-24zm52 0h24v61h-24z"/></g><path d="M165 119h30v38h-30z" fill="#075985"/><path d="M57 173h246v11H57z" fill="#0e7490"/><path d="m180 43 17 8-17 8-17-8z" fill="#fff"/><text x="180" y="72" textAnchor="middle" fill="#fff" fontSize="14" fontWeight="800">UNIVERSITY</text></g>
    <g fill="#34d399"><circle cx="40" cy="158" r="24"/><circle cx="320" cy="158" r="24"/></g><path d="M26 182h308" stroke="#0f766e" strokeLinecap="round" strokeWidth="8" opacity=".6"/>
  </svg>;
}

function CampusLandscape() {
  return <svg viewBox="0 0 1440 170" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-x-0 bottom-0 h-32 w-full opacity-60 sm:h-40 os-dark:opacity-20">
    <path d="M0 118c165-28 308 3 466-11 171-15 321-72 515-36 184 34 268-11 459-18v117H0Z" fill="#dbeafe"/><path d="M0 139c174-23 321 13 512 1 183-11 342-55 526-26 154 24 266-7 402-14v70H0Z" fill="#c7d2fe"/>
    <g fill="#a5b4fc" opacity=".48"><path d="M70 92h137v58H70zm27-31h83v89H97zm220 33h154v56H317zm44-37h67v93h-67zm183 42h91v51h-91zm181-21h181v72H725zm50-32h79v104h-79zm261 48h122v56h-122zm43-31h61v87h-61zm170 25h126v62h-126z"/></g>
    <g fill="#818cf8" opacity=".35"><circle cx="31" cy="105" r="25"/><path d="M27 105h8v48h-8z"/><circle cx="685" cy="102" r="22"/><path d="M681 102h8v53h-8z"/><circle cx="1398" cy="95" r="31"/><path d="M1394 95h8v60h-8z"/></g>
  </svg>;
}

const institutions = [
  { id:"school", name:"Schools", description:"K–12 School Edition", action:"Login to School", Illustration:SchoolCampus, accent:"text-orange-700 os-dark:text-orange-300", iconBg:"bg-orange-50 os-dark:bg-orange-950/40", border:"hover:border-orange-300 os-dark:hover:border-orange-700", button:"bg-[#b93800] hover:bg-[#982f00] focus-visible:outline-orange-500 os-dark:bg-[#b93800] os-dark:hover:bg-[#d1430b]", tick:"text-orange-600 os-dark:text-orange-400" },
  { id:"college", name:"College", description:"Degree & Professional College Edition", action:"Login to College", Illustration:CollegeCampus, accent:"text-violet-700 os-dark:text-violet-300", iconBg:"bg-violet-50 os-dark:bg-violet-950/40", border:"hover:border-violet-300 os-dark:hover:border-violet-700", button:"bg-violet-700 hover:bg-violet-800 focus-visible:outline-violet-500 os-dark:bg-[#5b21b6] os-dark:hover:bg-[#4c1d95]", tick:"text-violet-600 os-dark:text-violet-400" },
  { id:"university", name:"University", description:"Higher Education & Research Edition", action:"Login to University", Illustration:UniversityCampus, accent:"text-teal-700 os-dark:text-teal-300", iconBg:"bg-cyan-50 os-dark:bg-cyan-950/40", border:"hover:border-teal-300 os-dark:hover:border-teal-700", button:"bg-teal-700 hover:bg-teal-800 focus-visible:outline-teal-500 os-dark:bg-[#0f766e] os-dark:hover:bg-[#115e59]", tick:"text-teal-600 os-dark:text-teal-400" },
];

function InstitutionCard({ institution, onSelect }) {
  const { id, name, description, action, Illustration, accent, iconBg, border, button, tick } = institution;
  return <article className={`group relative flex min-w-0 flex-row items-center overflow-hidden rounded-3xl border border-slate-200/80 bg-white/90 p-3 shadow-[0_18px_55px_-30px_rgba(15,23,42,.35)] backdrop-blur transition duration-300 hover:-translate-y-1 hover:shadow-[0_26px_70px_-30px_rgba(15,23,42,.5)] sm:flex-col sm:p-4 lg:p-5 os-dark:border-slate-700 os-dark:bg-slate-900/85 os-dark:shadow-black/30 ${border}`}>
    <div className={`grid h-24 w-28 shrink-0 place-items-center overflow-hidden rounded-2xl p-1 sm:h-36 sm:w-full lg:h-40 ${iconBg}`}><Illustration /></div>
    <div className="min-w-0 flex-1 px-3 py-1 text-left sm:flex sm:w-full sm:flex-1 sm:flex-col sm:items-center sm:px-1 sm:pb-0 sm:pt-4 sm:text-center">
      <h3 className={`m-0 text-xl font-extrabold tracking-tight sm:text-2xl lg:text-[1.65rem] ${accent}`}>{name}</h3>
      <p className="mt-1 min-h-0 text-[13px] font-medium leading-snug text-slate-500 sm:mt-2 sm:min-h-10 sm:text-sm os-dark:text-slate-400">{description}</p>
      <div className="mt-2 hidden items-center gap-1.5 text-xs font-semibold text-slate-500 sm:flex os-dark:text-slate-400"><Check size={14} className={tick} aria-hidden="true" /> Dedicated institution portal</div>
      <button type="button" onClick={() => onSelect(id)} className={`mt-3 flex min-h-10 w-full items-center justify-center gap-2 rounded-xl px-3 text-[13px] font-bold text-white shadow-sm transition duration-200 hover:shadow-md focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-2 sm:mt-auto sm:min-h-11 sm:text-sm ${button}`} aria-label={`${action} — ${description}`}>
        <span className="truncate">{action}</span><ArrowUpRight size={17} className="shrink-0 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
      </button>
    </div>
  </article>;
}

export default function InstitutionSelector({ onSelect }) {
  return <main className="relative isolate min-h-screen min-h-dvh overflow-hidden bg-[linear-gradient(145deg,#f8fafc_0%,#f8f7ff_48%,#eff6ff_100%)] px-4 pb-24 pt-4 text-slate-950 sm:px-6 sm:pb-36 sm:pt-6 os-dark:bg-[linear-gradient(145deg,#080d1b_0%,#111327_48%,#081827_100%)] os-dark:text-white">
    <div aria-hidden="true" className="absolute -left-20 -top-24 h-64 w-64 rounded-full bg-violet-200/30 blur-3xl os-dark:bg-violet-900/20"/><div aria-hidden="true" className="absolute -right-24 top-24 h-72 w-72 rounded-full bg-cyan-200/30 blur-3xl os-dark:bg-cyan-900/20"/><CampusLandscape />
    <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-col">
      <header className="flex items-center justify-center gap-3 sm:gap-4" aria-label="GAINT Academy">
        <img src={academyLogo} alt="GAINT Academy logo" className="h-14 w-14 shrink-0 rounded-2xl object-contain shadow-[0_8px_24px_-12px_rgba(6,26,120,.7)] sm:h-16 sm:w-16"/>
        <div className="min-w-0 border-l border-slate-300 pl-3 text-left sm:pl-4 os-dark:border-slate-700"><p className="m-0 text-xl font-extrabold tracking-[-.04em] text-[#061a78] sm:text-2xl os-dark:text-white">GAINT <span className="text-[#f28c00]">Academy</span></p><p className="mt-0.5 max-w-[245px] text-[10px] font-semibold leading-snug tracking-wide text-slate-500 sm:max-w-none sm:text-xs os-dark:text-slate-400">One Academic Platform for Schools, Colleges &amp; Universities.</p></div>
      </header>
      <section className="mt-6 text-center sm:mt-8" aria-labelledby="institution-heading">
        <p className="mb-2 text-[11px] font-extrabold uppercase tracking-[.22em] text-indigo-600 sm:text-xs os-dark:text-indigo-300">Your learning community starts here</p>
        <h1 id="institution-heading" className="m-0 text-[2rem] font-extrabold tracking-[-.045em] text-slate-950 sm:text-4xl lg:text-[2.75rem] os-dark:text-white">Choose Your <span className="bg-gradient-to-r from-violet-700 to-blue-600 bg-clip-text text-transparent os-dark:from-violet-300 os-dark:to-cyan-300">Institution</span></h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 sm:mt-3 sm:text-base os-dark:text-slate-300">Select your institution type to continue to your dedicated portal.</p>
      </section>
      <section className="mt-5 grid grid-cols-1 gap-3 sm:mt-7 sm:grid-cols-3 sm:gap-4 lg:mt-8 lg:gap-6" aria-label="Institution types">{institutions.map(institution => <InstitutionCard key={institution.id} institution={institution} onSelect={onSelect}/>)}</section>
      <footer className="mt-5 text-center text-[11px] font-medium text-slate-500 sm:mt-7 sm:text-xs os-dark:text-slate-400">Secure access · Institution-specific workspace · Role-based permissions</footer>
    </div>
  </main>;
}
