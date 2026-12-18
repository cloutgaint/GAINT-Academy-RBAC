import React from "react";
import { ArrowRight, BookOpen, GraduationCap, Landmark } from "lucide-react";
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
  return <svg viewBox="0 0 1440 190" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-x-0 bottom-0 h-32 w-full opacity-80 sm:h-44 lg:h-48 os-dark:opacity-20">
    <path d="M0 122c159-30 299 1 452-12 191-16 339-68 532-34 175 31 280-12 456-20v134H0Z" fill="#ede9fe"/><path d="M0 151c174-23 321 13 512 1 183-11 342-55 526-26 154 24 266-7 402-14v78H0Z" fill="#ddd6fe"/>

    {/* K-12 school: pitched roof, flag, clock and classroom wings. */}
    <g opacity=".56" transform="translate(42.9 0) scale(.78 1)">
      <path d="M78 112h235v50H78z" fill="#a5b4fc"/><path d="M52 114 195 65l145 49Z" fill="#8b8ff0"/><path d="M150 88h90v74h-90z" fill="#c7d2fe"/><path d="m195 64 52 26H143z" fill="#7c83e8"/>
      <circle cx="195" cy="111" r="12" fill="#eef2ff"/><path d="M195 104v8l6 3" fill="none" stroke="#818cf8" strokeWidth="3" strokeLinecap="round"/><path d="M184 134h22v28h-22z" fill="#818cf8"/>
      <g fill="#e0e7ff"><path d="M94 126h18v15H94zm31 0h18v15h-18zm122 0h18v15h-18zm31 0h18v15h-18z"/></g><path d="M192 64V46h4v18" stroke="#7377da" strokeWidth="3"/><path d="M196 47h25l-6 8 6 8h-25z" fill="#a78bfa"/>
    </g>

    {/* Central college: long academic wings and a recognisable clock tower. */}
    <g opacity=".62" transform="translate(230.4 0) scale(.68 1)">
      <path d="M470 116h204v48H470zm296 0h204v48H766z" fill="#a5b4fc"/><path d="M454 116h236l-18-13H473zm296 0h236l-18-13H769z" fill="#8b8ff0"/>
      <path d="M665 84h110v80H665z" fill="#c7d2fe"/><path d="M680 56h80v108h-80z" fill="#afbaf8"/><path d="m720 35 49 24h-98z" fill="#7c83e8"/><path d="M711 35V21h18v14" fill="#9298ed"/>
      <circle cx="720" cy="78" r="15" fill="#eef2ff"/><path d="M720 69v10l7 4" fill="none" stroke="#818cf8" strokeWidth="3" strokeLinecap="round"/><path d="M705 128h30v36h-30z" fill="#7c83e8"/>
      <g fill="#e0e7ff"><path d="M490 129h18v15h-18zm30 0h18v15h-18zm30 0h18v15h-18zm44 0h18v15h-18zm30 0h18v15h-18zm174 0h18v15h-18zm30 0h18v15h-18zm44 0h18v15h-18zm30 0h18v15h-18zm30 0h18v15h-18z"/></g>
    </g>

    {/* University: domed library with columned façade and separate research hall. */}
    <g opacity=".58" transform="translate(267.1 0) scale(.78 1)">
      <path d="M1060 110h190v54h-190z" fill="#a5b4fc"/><path d="M1038 112h234l-117-38z" fill="#858be8"/><path d="M1081 114h148v50h-148z" fill="#c7d2fe"/>
      <path d="M1112 78c0-28 19-47 43-47s43 19 43 47" fill="#9da8f4"/><path d="M1151 31V17h8v14" stroke="#7377da" strokeWidth="4"/><circle cx="1155" cy="15" r="5" fill="#818cf8"/>
      <g fill="#eef2ff"><path d="M1095 117h14v43h-14zm27 0h14v43h-14zm54 0h14v43h-14zm27 0h14v43h-14z"/></g><path d="M1142 132h26v32h-26z" fill="#7c83e8"/>
      <path d="M1288 105h92v59h-92z" fill="#a5b4fc"/><path d="m1278 106 56-27 56 27z" fill="#8b8ff0"/><g fill="#e0e7ff"><path d="M1302 120h15v16h-15zm34 0h15v16h-15zm-34 22h15v16h-15zm34 0h15v16h-15z"/></g>
    </g>

    {/* Varied landscaping: round, conical and clustered trees. */}
    <g opacity=".55"><g fill="#818cf8"><circle cx="30" cy="121" r="24"/><circle cx="386" cy="133" r="17"/><circle cx="1010" cy="130" r="20"/><circle cx="1410" cy="111" r="28"/></g><g fill="#a78bfa"><path d="m353 155 22-51 22 51zm633 4 18-44 18 44z"/><circle cx="414" cy="144" r="13"/><circle cx="984" cy="144" r="13"/></g><g stroke="#818cf8" strokeWidth="6"><path d="M30 120v46M386 133v33M1010 130v36M1410 111v55"/></g></g>
    <path d="M0 165c197-6 311 25 491 19 176-6 295-34 463-20 170 14 285 5 486-1v27H0Z" fill="#8b5cf6" opacity=".88"/><path d="M0 176c170-9 307-8 477 14H0Z" fill="#6d28d9"/><path d="M1440 172c-154-10-291-3-458 18h458Z" fill="#7c3aed"/>
    <path d="m645 190 74-35 78 35" fill="#f8fafc" opacity=".92"/>
  </svg>;
}

function LeafCanopy() {
  return <svg viewBox="0 0 410 220" aria-hidden="true" className="pointer-events-none absolute -left-10 -top-8 hidden h-52 w-96 lg:block os-dark:opacity-30">
    <path d="M0 34c91 8 145 43 209 117" fill="none" stroke="#5b3a20" strokeWidth="12" strokeLinecap="round"/>
    <path d="M18 15c86 21 150 58 218 134M90 0c38 49 75 81 134 116" fill="none" stroke="#6f4a25" strokeWidth="6" strokeLinecap="round"/>
    <g><ellipse cx="20" cy="35" rx="37" ry="18" fill="#65a30d" transform="rotate(30 20 35)"/><ellipse cx="70" cy="20" rx="38" ry="19" fill="#84cc16" transform="rotate(15 70 20)"/><ellipse cx="114" cy="39" rx="35" ry="17" fill="#4d7c0f" transform="rotate(-28 114 39)"/><ellipse cx="158" cy="20" rx="35" ry="17" fill="#a3e635" transform="rotate(16 158 20)"/><ellipse cx="198" cy="46" rx="39" ry="18" fill="#65a30d" transform="rotate(35 198 46)"/><ellipse cx="248" cy="30" rx="36" ry="17" fill="#84cc16" transform="rotate(-20 248 30)"/><ellipse cx="289" cy="55" rx="33" ry="16" fill="#4d7c0f" transform="rotate(28 289 55)"/><ellipse cx="338" cy="38" rx="37" ry="18" fill="#a3e635" transform="rotate(18 338 38)"/><ellipse cx="53" cy="77" rx="37" ry="18" fill="#4d7c0f" transform="rotate(-40 53 77)"/><ellipse cx="101" cy="91" rx="35" ry="17" fill="#65a30d" transform="rotate(40 101 91)"/><ellipse cx="148" cy="74" rx="36" ry="17" fill="#84cc16" transform="rotate(-25 148 74)"/><ellipse cx="199" cy="98" rx="38" ry="18" fill="#4d7c0f" transform="rotate(37 199 98)"/><ellipse cx="252" cy="83" rx="36" ry="17" fill="#a3e635" transform="rotate(-15 252 83)"/><ellipse cx="303" cy="105" rx="37" ry="18" fill="#65a30d" transform="rotate(35 303 105)"/></g>
  </svg>;
}

const institutions = [
  { id:"school", name:"Schools", description:"K–12 School Edition", action:"Login to School", Illustration:SchoolCampus, Icon:BookOpen, accent:"text-[#11194f] os-dark:text-orange-300", iconBg:"bg-[linear-gradient(135deg,#fff4dd,#fffaf1)] os-dark:bg-orange-950/40", border:"border-orange-200/90 hover:border-orange-300 os-dark:border-orange-900/60", iconPill:"from-amber-400 to-orange-600", button:"from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 focus-visible:outline-orange-500" },
  { id:"college", name:"College", description:"Degree & Professional College Edition", action:"Login to College", Illustration:CollegeCampus, Icon:GraduationCap, accent:"text-[#11194f] os-dark:text-violet-300", iconBg:"bg-[linear-gradient(135deg,#eeeaff,#faf8ff)] os-dark:bg-violet-950/40", border:"border-violet-200/90 hover:border-violet-300 os-dark:border-violet-900/60", iconPill:"from-violet-500 to-purple-700", button:"from-violet-500 to-purple-700 hover:from-violet-600 hover:to-purple-800 focus-visible:outline-violet-500" },
  { id:"university", name:"University", description:"Higher Education & Research Edition", action:"Login to University", Illustration:UniversityCampus, Icon:Landmark, accent:"text-[#11194f] os-dark:text-teal-300", iconBg:"bg-[linear-gradient(135deg,#dff9fc,#f3fdff)] os-dark:bg-cyan-950/40", border:"border-cyan-200/90 hover:border-cyan-300 os-dark:border-cyan-900/60", iconPill:"from-cyan-400 to-teal-600", button:"from-cyan-500 to-teal-600 hover:from-cyan-600 hover:to-teal-700 focus-visible:outline-teal-500" },
];

function InstitutionCard({ institution, onSelect }) {
  const { id, name, description, action, Illustration, Icon, accent, iconBg, border, iconPill, button } = institution;
  return <article className={`group relative flex min-w-0 flex-row items-center overflow-hidden rounded-[28px] border bg-white/90 p-3 shadow-[0_22px_55px_-28px_rgba(49,46,129,.32)] backdrop-blur transition duration-300 hover:-translate-y-1.5 hover:shadow-[0_30px_65px_-28px_rgba(49,46,129,.42)] sm:min-h-[385px] sm:flex-col sm:p-1.5 lg:min-h-[398px] os-dark:bg-slate-900/90 os-dark:shadow-black/30 ${border}`}>
    <div className={`grid h-24 w-28 shrink-0 place-items-center overflow-hidden rounded-[22px] p-1 sm:h-[174px] sm:w-full lg:h-[185px] ${iconBg}`}><Illustration /></div>
    <div className="min-w-0 flex-1 px-3 py-1 text-left sm:flex sm:w-full sm:flex-col sm:items-center sm:px-5 sm:pb-5 sm:pt-3 sm:text-center">
      <div className="flex items-center gap-3">
        <span className={`hidden size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg sm:flex ${iconPill}`}><Icon size={23} strokeWidth={2} aria-hidden="true" /></span>
        <h3 className={`m-0 text-xl font-extrabold tracking-tight sm:text-[1.75rem] ${accent}`}>{name}</h3>
      </div>
      <p className="mt-1 min-h-0 text-[13px] font-medium leading-snug text-slate-500 sm:mt-2 sm:min-h-8 sm:text-[15px] os-dark:text-slate-300">{description}</p>
      <button type="button" onClick={() => onSelect(id)} className={`mt-3 flex min-h-10 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r px-2 text-[13px] font-extrabold text-white shadow-md transition duration-200 hover:shadow-lg focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-2 sm:mt-auto sm:min-h-12 sm:gap-4 sm:px-3 sm:text-base ${button}`} aria-label={`${action} — ${description}`}>
        <span className="whitespace-nowrap">{action}</span><ArrowRight size={20} className="shrink-0 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
      </button>
    </div>
  </article>;
}

export default function InstitutionSelector({ onSelect }) {
  return <main className="relative isolate min-h-screen min-h-dvh overflow-hidden bg-[radial-gradient(circle_at_50%_10%,#ffffff_0%,#f8f8ff_42%,#f1efff_100%)] px-4 pb-24 pt-3 text-slate-950 sm:px-6 sm:pb-40 sm:pt-5 os-dark:bg-[radial-gradient(circle_at_50%_10%,#151a31_0%,#0d1225_48%,#080d1b_100%)] os-dark:text-white">
    <div aria-hidden="true" className="absolute -left-24 top-16 h-80 w-80 rounded-full bg-violet-200/30 blur-3xl os-dark:bg-violet-900/20"/><div aria-hidden="true" className="absolute -right-24 top-16 h-96 w-96 rounded-full bg-blue-200/35 blur-3xl os-dark:bg-cyan-900/20"/><div aria-hidden="true" className="absolute right-[-8%] top-[-20%] h-[62%] w-[35%] rotate-[32deg] rounded-[45%] bg-blue-200/30 os-dark:bg-blue-900/10"/><LeafCanopy/><CampusLandscape />
    <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col">
      <header className="flex items-center justify-center gap-3 sm:gap-5" aria-label="GAINT Academy">
        <img src={academyLogo} alt="GAINT Academy logo" className="h-14 w-14 shrink-0 rounded-2xl object-contain shadow-[0_8px_24px_-12px_rgba(6,26,120,.7)] sm:h-20 sm:w-20 lg:h-[86px] lg:w-[86px]"/>
        <div className="min-w-0 text-left"><p className="m-0 text-xl font-black italic tracking-[-.04em] text-[#f97300] sm:text-4xl lg:text-[3.2rem]">GAINT <span className="not-italic text-[#081955] os-dark:text-white">Academy</span></p><div className="mt-0.5 flex items-center gap-2 text-[9px] font-semibold leading-snug text-[#101b4f] sm:text-xs os-dark:text-slate-300"><span className="hidden h-px w-8 bg-[#26376d] sm:block"/><span>One Academic Platform for Schools, Colleges &amp; Universities</span><span className="hidden h-px w-8 bg-[#26376d] sm:block"/></div></div>
      </header>
      <section className="mt-5 text-center sm:mt-8 lg:mt-9" aria-labelledby="institution-heading">
        <h1 id="institution-heading" className="m-0 text-[2rem] font-black tracking-[-.045em] text-[#081955] sm:text-5xl lg:text-[3.6rem] os-dark:text-white">Choose Your <span className="relative inline-block bg-gradient-to-r from-violet-700 to-purple-500 bg-clip-text text-transparent after:absolute after:-bottom-1 after:left-[5%] after:h-1 after:w-[90%] after:rounded-full after:bg-gradient-to-r after:from-amber-400 after:to-orange-500 after:content-[''] os-dark:from-violet-300 os-dark:to-cyan-300">Institution</span></h1>
        <p className="mx-auto mt-4 max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-xl os-dark:text-slate-300">Select the type of institution you belong to and login to continue</p>
      </section>
      <section className="mx-auto mt-5 grid w-full max-w-[1180px] grid-cols-1 gap-3 sm:mt-9 sm:grid-cols-3 sm:gap-5 lg:mt-10 lg:gap-6" aria-label="Institution types">{institutions.map(institution => <InstitutionCard key={institution.id} institution={institution} onSelect={onSelect}/>)}</section>
    </div>
  </main>;
}
