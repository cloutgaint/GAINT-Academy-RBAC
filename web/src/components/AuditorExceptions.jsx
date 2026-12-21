import React, { useMemo, useState } from "react";
import { AlarmClock, CircleCheck, FileWarning, Flame } from "lucide-react";
import { t } from "../i18n.js";
import {
  Alert, DataTable, Filters, Kpi, KpiGrid, Loading, PageHeader, Panel, SearchField, SelectField, StatusBadge, Workspace,
  errorMessage, formatDate, isOverdue, riskBand, riskScore, useAuditorResources,
} from "./auditor-ui";

export default function AuditorExceptions({ edition, scopeKey }) {
  const { data, errors, loading, refreshing, loadedAt, reload } = useAuditorResources(
    { findings: "/api/v1/compliance/findings", controls: "/api/v1/compliance/controls" },
    scopeKey,
  );
  const [query, setQuery] = useState(""), [status, setStatus] = useState("OPEN"), [risk, setRisk] = useState("ALL"), [due, setDue] = useState("ALL");
  const controlNames = useMemo(() => Object.fromEntries((data.controls || []).map((c) => [c.id, `${c.code} · ${c.title}`])), [data.controls]);
  const findings = useMemo(() => (data.findings || []).map((f) => {
    const score = riskScore(f);
    return { ...f, score, band: riskBand(score), overdue: isOverdue(f) };
  }), [data.findings]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return findings
      .filter((f) =>
        (status === "ALL" || (status === "OPEN" ? f.status !== "Closed" : f.status === status)) &&
        (risk === "ALL" || f.band === risk) &&
        (due === "ALL" || (due === "OVERDUE" ? f.overdue : !f.overdue)) &&
        (!q || [f.title, f.description, f.owner, f.corrective_action, f.resolution, controlNames[f.control_id]].some((v) => String(v || "").toLowerCase().includes(q))))
      .sort((a, b) => Number(b.overdue) - Number(a.overdue) || b.score - a.score);
  }, [findings, query, status, risk, due, controlNames]);
  const open = findings.filter((f) => f.status !== "Closed");

  return (
    <Workspace className="auditor-exceptions">
      <PageHeader edition={edition} icon={FileWarning} title="Exception Reports" description="Risk findings and corrective actions raised against compliance controls, ranked by overdue status and risk." onRefresh={reload} refreshing={refreshing} loadedAt={loadedAt} />
      {loading ? <Loading /> : errors.findings ? <Alert onRetry={reload}>{errorMessage(errors.findings, "Unable to load exception reports.")}</Alert> : (
        <>
          <KpiGrid>
            <Kpi label="Open findings" actionLabel="Show open findings" value={open.length} hint={t("{{count}} total recorded", { count: findings.length })} icon={FileWarning} tone="info" onClick={() => { setStatus("OPEN"); setRisk("ALL"); setDue("ALL"); }} />
            <Kpi label="High risk" actionLabel="Show high-risk open findings" value={open.filter((f) => f.band === "High").length} hint="Open, risk score 15–25" icon={Flame} tone="bad" onClick={() => { setStatus("OPEN"); setRisk("High"); setDue("ALL"); }} />
            <Kpi label="Overdue" actionLabel="Show overdue findings" value={open.filter((f) => f.overdue).length} hint="Past due date, not closed" icon={AlarmClock} tone="warn" onClick={() => { setStatus("OPEN"); setRisk("ALL"); setDue("OVERDUE"); }} />
            <Kpi label="Closed" actionLabel="Show closed findings" value={findings.length - open.length} hint="Independently closed" icon={CircleCheck} tone="good" onClick={() => { setStatus("Closed"); setRisk("ALL"); setDue("ALL"); }} />
          </KpiGrid>
          <Panel title="Exception register" meta={t("{{count}} findings shown", { count: filtered.length })}>
            <Filters>
              <SearchField value={query} onChange={setQuery} placeholder="Finding, owner, control or action" />
              <SelectField label="Status" value={status} onChange={setStatus} options={[["OPEN", "All open"], ["ALL", "All statuses"], ["Open", "Open"], ["In progress", "In progress"], ["Resolved", "Resolved"], ["Closed", "Closed"]]} />
              <SelectField label="Risk" value={risk} onChange={setRisk} options={[["ALL", "All risk levels"], ["High", "High"], ["Medium", "Medium"], ["Low", "Low"]]} />
              <SelectField label="Due date" value={due} onChange={setDue} options={[["ALL", "Any due date"], ["OVERDUE", "Overdue"], ["ONTRACK", "On track"]]} />
            </Filters>
            <DataTable
              caption="Exception register"
              rowKey={(f) => f.id}
              rows={filtered}
              emptyTitle={findings.length ? "No findings match these filters" : "No exceptions recorded"}
              emptyHint={findings.length ? "Change the filters to include closed or lower-risk findings." : "Findings raised by the Institution Admin will appear here."}
              columns={[
                { key: "risk", label: "Risk", render: (f) => <span className="grid gap-1"><StatusBadge value={f.band} /><span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">{f.score}/25</span></span> },
                { key: "title", label: "Finding", className: "min-w-52", render: (f) => <span className="grid gap-0.5"><b>{f.title}</b><small className="text-slate-500 dark:text-slate-400">{f.description}</small></span> },
                { key: "control", label: "Control", render: (f) => controlNames[f.control_id] || t("Control #{{id}}", { id: f.control_id }) },
                { key: "owner", label: "Owner" },
                { key: "due", label: "Due", render: (f) => <span className="grid gap-1 whitespace-nowrap">{formatDate(f.due, false)}{f.overdue && <StatusBadge value="Overdue" />}</span> },
                { key: "corrective_action", label: "Corrective action", className: "min-w-52" },
                { key: "status", label: "Status", render: (f) => <span className="grid gap-1"><StatusBadge value={f.status} />{f.resolution && <small className="text-slate-500 dark:text-slate-400">{f.resolution}</small>}</span> },
              ]}
            />
          </Panel>
        </>
      )}
    </Workspace>
  );
}
