import { ShieldCheck } from "lucide-react";
import { t } from "../i18n.js";
import React, { useEffect, useState, useRef } from "react";
import { api } from "../api";
import { session } from "../session.js";
import { currentLocation } from "../location.js";
import { backgroundTracking } from "../background-tracking.js";
export default function StudentSafety() {
  const [loc, setLoc] = useState(null),
    [error, setError] = useState("");
  useEffect(() => {
    api
      .get("/api/v1/location/me")
      .then((r) => setLoc(r.data))
      .catch((e) => setError(e?.response?.data?.detail || e.message));
  }, []);
  return (
    <>
      <div className="page-title flex flex-wrap items-center justify-between gap-3 college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
 <h1 className="flex min-w-0 items-center gap-3"><ShieldCheck size={24} className="shrink-0" aria-hidden="true"/><span>My Safety</span></h1>
          <p>Your own approved safety/location status.</p>
        </div>
      </div>
      {error && <div className="error">{error}</div>}
 <section className="panel college-studentsafety university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!"><style>{`.college-web .college-studentsafety :is(h1,h2,h3){margin:0;line-height:1.35}.college-web .college-studentsafety :is(p,small,td){overflow-wrap:anywhere}.college-web .college-studentsafety button{min-height:40px;white-space:normal}.college-web .college-studentsafety .readonly-note{background:var(--c-bg);color:var(--c-text);border:1px solid var(--c-border)}@media(max-width:600px){.college-web .college-studentsafety button{min-height:44px}} .college-web .college-studentsafety{display:grid;gap:12px;min-width:0}.college-web .college-studentsafety>p[role=status]:empty{display:none}.college-web .college-studentsafety .record-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:12px;align-items:end}.college-web .college-studentsafety .record-form :is(h2,h3,fieldset,textarea){grid-column:1/-1}.college-web .college-studentsafety .record-form label{min-width:0;overflow-wrap:anywhere}.college-web .college-studentsafety .record-form :is(input:not([type=checkbox]):not([type=radio]),select,textarea){width:100%;min-height:44px;min-width:0}.college-web .college-studentsafety fieldset{min-width:0;border-color:var(--c-border);border-radius:10px}.college-web .college-studentsafety td button{margin:3px}.college-web .college-studentsafety :is(h2,h3){color:var(--c-text)}@media(max-width:600px){.college-web .college-studentsafety .record-form{grid-template-columns:1fr}}`}</style>
        <h3>Location Sharing</h3>
        <p>
          <b>Status:</b> {loc?.available ? loc.status : "Unavailable"}
        </p>
        {loc?.available && (
          <>
            <p>
              <b>Context:</b> {loc.tracking_context}
            </p>
            <p>
              <b>Location:</b> {loc.latitude}, {loc.longitude}
            </p>
          </>
        )}
        <div className="readonly-note">
          Use the mobile app to send real GPS updates with permission.
        </div>
      </section>
    </>
  );
}
