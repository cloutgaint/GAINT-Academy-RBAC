import React from "react";
import { t } from "../i18n.js";
import { universityPalette } from "../universityTheme.js";
import { ArrowRight, ShieldCheck } from "lucide-react";

function AcademyMark() {
  return <img src={import.meta.env.BASE_URL + "gaint-academy-logo.svg"} alt="" width="96" height="96" className="size-16 object-contain sm:size-20"/>;
}

function SchoolIllustration() {
  return <svg viewBox="0 0 260 150" aria-hidden="true" className="h-full w-full">
    <path fill="#53617c" d="M128 5h5v32h-5z"/><path fill="#fa5b64" d="M133 8h28l-5 10 5 10h-28z"/><circle cx="35" cy="124" r="18" fill="#63c78a"/><circle cx="224" cy="124" r="18" fill="#63c78a"/><path fill="#86d7a1" d="M26 139v-23h7v23zm198 0v-23h7v23z"/><path fill="#986276" d="m130 31 59 43H71z"/><path fill="#ffd8a7" d="M80 70h100v68H80z"/><path fill="#ffc979" d="m130 42 34 30v66H96V72z"/><rect x="113" y="96" width="34" height="42" rx="6" fill="#5b5b89"/><circle cx="130" cy="72" r="15" fill="#fff"/><circle cx="130" cy="72" r="11" fill="#dce7ff"/><path stroke="#6379a7" strokeLinecap="round" strokeWidth="3" d="M130 65v8l5 3"/><g fill="#6e94dc"><path d="M89 91h14v17H89zm0 24h14v17H89zm68-24h14v17h-14zm0 24h14v17h-14z"/></g><path fill="#935b72" d="M68 71h30v12H68zm94 0h30v12h-30z"/><path fill="#7db57c" d="M20 138h220v7H20z"/>
  </svg>;
}

function UniversityIllustration() {
  return <svg viewBox="0 0 260 150" aria-hidden="true" className="h-full w-full">
    <g fill="#f6bd4c"><path d="M45 132c-13-24-10-47 7-68-1 27 2 47 15 68z"/><path d="M215 132c13-24 10-47-7-68 1 27-2 47-15 68z"/></g><g fill="#59bf81"><circle cx="53" cy="126" r="20"/><circle cx="207" cy="126" r="20"/></g><path fill="#7c99d8" d="m130 13 73 35H57z"/><path fill="#6685ca" d="m130 23 53 25H77z"/><path fill="#879fdb" d="M69 48h122v13H69zM61 132h138v9H61z"/><path fill="#dfe7f8" d="M73 61h114v71H73z"/><g fill="#728dcb"><path d="M81 66h15v63H81zm28 0h15v63h-15zm28 0h15v63h-15zm28 0h15v63h-15z"/></g><g fill="#f5f8ff"><path d="M85 70h7v55h-7zm28 0h7v55h-7zm28 0h7v55h-7zm28 0h7v55h-7z"/></g><path fill="#728dcb" d="M70 125h120v9H70z"/><path fill="#fff" d="m130 27 15 7-15 7-15-7z"/><text x="130" y="57" textAnchor="middle" fontSize="11" fontWeight="800" fill="#fff">University</text>
  </svg>;
}

function CollegeIllustration() {
  return <svg viewBox="0 0 260 150" aria-hidden="true" className="h-full w-full">
    <g fill="#59bf81"><circle cx="29" cy="123" r="19"/><circle cx="231" cy="123" r="19"/></g><path fill="#74b482" d="M26 139v-24h6v24zm202 0v-24h6v24z"/><path fill="#eed0c9" d="M55 65h150v73H55z"/><path fill="#7198d6" d="M58 82h35v56H58zm109 0h35v56h-35z"/><g fill="#c8dcf4"><path d="M67 92h9v13h-9zm12 0h9v13h-9zm-12 22h9v13h-9zm12 0h9v13h-9zm97-22h9v13h-9zm12 0h9v13h-9zm-12 22h9v13h-9zm12 0h9v13h-9z"/></g><path fill="#f5dfd5" d="M95 54h70v84H95z"/><path fill="#e8bbae" d="m130 19 51 28v10H79V47z"/><path fill="#f3d1c6" d="m130 27 37 20H93z"/><path fill="#fff0e9" d="M103 77h10v61h-10zm22 0h10v61h-10zm22 0h10v61h-10z"/><path fill="#4f5886" d="M119 105h22v33h-22z"/><text x="130" y="68" textAnchor="middle" fontSize="16" fontWeight="900" fill="#40517a">COLLEGE</text><path fill="#81b383" d="M17 138h226v7H17z"/>
  </svg>;
}

const institutions = [
  { id:"school", name:"Schools", Illustration:SchoolIllustration, description:"Learn, play and grow together.", surface:"bg-sky-50", action:"bg-emerald-700 group-hover:bg-emerald-800", edge:"hover:border-emerald-400" },
  { id:"university", name:"University", Illustration:UniversityIllustration, description:"Discover knowledge. Create impact.", surface:"bg-(--u-bg)", action:"bg-(--u-primary) group-hover:bg-(--u-primary-hover)", edge:`${universityPalette} hover:border-(--u-highlight) focus-visible:outline-(--u-focus)` },
  { id:"college", name:"College", Illustration:CollegeIllustration, description:"Build skills. Shape your future.", surface:"bg-violet-50", action:"bg-violet-700 group-hover:bg-violet-800", edge:"hover:border-violet-400" },
];

function InstitutionCard({ institution, onSelect }) {
  const { id, name, Illustration, description, surface, action, edge } = institution;
  return <button type="button" onClick={() => onSelect(id)} className={`group flex min-w-0 items-center gap-3 max-[360px]:flex-col max-[360px]:items-stretch rounded-2xl border border-slate-200 bg-white p-3 text-slate-900 shadow-sm transition duration-200 hover:shadow-lg motion-safe:hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 md:flex-col md:items-stretch md:p-4 os-dark:border-slate-700 os-dark:bg-slate-900 os-dark:text-white ${edge}`}>
    <span className={`flex h-24 w-28 max-[360px]:w-full shrink-0 items-center justify-center rounded-xl md:h-44 md:w-full ${surface}`}><Illustration/></span>
    <span className="flex min-w-0 flex-1 flex-col items-start text-left wrap-anywhere md:px-2 md:pb-2">
      <strong className="text-xl font-bold tracking-tight md:text-2xl">{t(name)}</strong>
      <span className="mt-1 text-sm leading-relaxed text-slate-600 os-dark:text-slate-300">{t(description)}</span>
      <span className={`mt-3 flex min-h-10 w-full min-w-0 flex-wrap items-center justify-between gap-2 rounded-lg px-3 text-sm font-semibold text-white transition-colors md:mt-5 md:min-h-12 ${action}`}>{t("Login")} <ArrowRight size={19} aria-hidden="true"/></span>
    </span>
  </button>;
}

export default function InstitutionSelector({ onSelect }) {
  return <main className="relative isolate min-h-screen min-h-dvh overflow-hidden bg-[radial-gradient(circle_at_50%_18%,#ffffff_0_18%,transparent_48%),linear-gradient(145deg,#fbfbff_0%,#ffffff_52%,#f2f0ff_100%)] px-4 pb-6 pt-5 text-[#11183e] sm:px-6 sm:pb-8 sm:pt-8 os-dark:bg-[linear-gradient(145deg,#080d1b,#111327_52%,#081827)] os-dark:text-white">

    <div className="relative z-10 mx-auto w-full max-w-280 text-center">
      <header className="flex flex-col items-center" aria-label="GAINT Academy"><AcademyMark/><p className="-mt-1 bg-linear-to-r from-[#182b74] to-[#5a2ed1] bg-clip-text text-3xl font-extrabold leading-none tracking-[-.055em] text-transparent sm:text-4xl">GAINT <span className="text-orange-600">Academy</span></p></header>
      <section className="mt-6 sm:mt-9" aria-labelledby="welcome-heading"><h1 id="welcome-heading" className="m-0 text-[clamp(24px,6vw,30px)] font-extrabold tracking-[-.035em] sm:text-4xl">Welcome to GAINT Academy</h1><p className="mt-2 text-base text-[#3d4563] sm:text-lg os-dark:text-slate-300">Select your institution type to log in</p></section>
      <section className="mt-8 grid grid-cols-1 gap-3 sm:mt-8 md:grid-cols-3 md:gap-6" aria-label="Institution types">{institutions.map(institution => <InstitutionCard key={institution.id} institution={institution} onSelect={onSelect}/>)}</section>
      <footer className="mx-auto mt-8 flex max-w-xl flex-wrap items-center justify-center gap-x-3 gap-y-2 border-t border-violet-200/60 pt-5 text-sm text-slate-600 sm:mt-12 os-dark:border-slate-700 os-dark:text-slate-300"><ShieldCheck size={18} className="text-violet-600" aria-hidden="true"/><span>Secure institution access</span><span aria-hidden="true">·</span><span>One platform. Every institution.</span></footer>
    </div>
  </main>;
}
