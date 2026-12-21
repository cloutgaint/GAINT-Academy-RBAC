import React, { useMemo, useState } from "react";
import { CircleCheck, CircleDashed, ShieldAlert, ShieldCheck } from "lucide-react";
import { t } from "../i18n.js";
import {
  Alert, DataTable, Filters, Kpi, KpiGrid, Loading, Notice, PageHeader, Panel, SearchField, SelectField, StatusBadge, Workspace,
  errorMessage, useAuditorResources,
} from "./auditor-ui";

const ROOT = "/api/v1/compliance";

export default function AuditorCompliance({ edition, scopeKey }) {
  const { data, errors, loading, refreshing, loadedAt, reload } = useAuditorResources(
    { controls: ROOT + "/controls", findings: ROOT + "/findings", evidence: ROOT + "/evidence" },
    scopeKey,
  );
  const [query, setQuery] = useState(""), [status, setStatus] = useState("ALL"), [framework, setFramework] = useState("ALL");
  const controls = data.controls || [];
  const linked = !errors.findings && !errors.evidence;
  const rows = useMemo(() => {
    const findings = data.findings || [], evidence = data.evidence || [];
    return controls.map((c) => {
      const open = findings.filter((f) => f.control_id === c.id && f.status !== "Closed").length;
      const verified = evidence.filter((e) => e.control_id === c.id && e.status === "Verified").length;
      return { ...c, open, verified, ready: verified > 0 && open === 0 };
    });
  }, [controls, data.findings, data.evidence]);
  const frameworks = useMemo(() => [...new Set(controls.map((c) => c.framework).filter(Boolean))].sort(), [controls]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((c) =>
      (status === "ALL" || c.status === status) &&
      (framework === "ALL" || c.framework === framework) &&
      (!q || [c.code, c.title, c.framework, c.requirement].some((v) => String(v || "").toLowerCase().includes(q))));
  }, [rows, query, status, framework]);
  const count = (s) => controls.filter((c) => c.status === s).length;
  const rate = controls.length ? Math.round((count("Compliant") / controls.length) * 100) + "%" : "—";

  return (
    <Workspace className="auditor-compliance">
      <PageHeader edition={edition} icon={ShieldCheck} title="Compliance" description="Control checklist and status across the current institution. Changes are made by the Institution Admin; auditors review only." onRefresh={reload} refreshing={refreshing} loadedAt={loadedAt} />
      {loading ? <Loading /> : errors.controls ? <Alert onRetry={reload}>{errorMessage(errors.controls, "Unable to load compliance controls.")}</Alert> : (
        <>
          <KpiGrid>
            <Kpi label="Controls" value={controls.length} hint={t("Compliance rate {{rate}}", { rate })} icon={ShieldCheck} tone="info" />
            <Kpi label="Compliant" value={count("Compliant")} hint="Verified evidence, no open findings" icon={CircleCheck} tone="good" />
            <Kpi label="Noncompliant" value={count("Noncompliant")} hint="Findings raised against the control" icon={ShieldAlert} tone="bad" />
            <Kpi label="Pending" value={count("Pending")} hint="Awaiting assessment" icon={CircleDashed} tone="warn" />
          </KpiGrid>
          {!linked && <Notice>{t("Finding and evidence links are unavailable for your current permissions.")}</Notice>}
          <Panel title="Compliance checklist" meta={t("{{count}} controls in scope", { count: filtered.length })}>
            <Filters>
              <SearchField value={query} onChange={setQuery} placeholder="Code, control, framework or requirement" />
              <SelectField label="Status" value={status} onChange={setStatus} options={[["ALL", "All statuses"], ["Compliant", "Compliant"], ["Noncompliant", "Noncompliant"], ["Pending", "Pending"]]} />
              <SelectField label="Framework" value={framework} onChange={setFramework} options={[["ALL", "All frameworks"], ...frameworks.map((f) => [f, f])]} />
            </Filters>
            <DataTable
              caption="Compliance checklist"
              rowKey={(c) => c.id}
              rows={filtered}
              emptyTitle={controls.length ? "No controls match these filters" : "No compliance controls yet"}
              emptyHint={controls.length ? "Clear the search or filters to see all controls." : "Controls appear here once the Institution Admin registers them."}
              columns={[
                { key: "code", label: "Code", render: (c) => <span className="font-mono text-xs font-semibold">{c.code}</span> },
                { key: "title", label: "Control", render: (c) => <span className="font-semibold">{c.title}</span> },
                { key: "framework", label: "Framework" },
                { key: "requirement", label: "Requirement", className: "min-w-56 text-slate-600 dark:text-slate-300" },
                ...(linked ? [
                  { key: "open", label: "Open findings", render: (c) => <span className="tabular-nums">{c.open}</span> },
                  { key: "verified", label: "Verified evidence", render: (c) => <span className="tabular-nums">{c.verified}</span> },
                  { key: "ready", label: "Readiness", render: (c) => <StatusBadge value={c.ready ? "Ready" : "Gaps"} tone={c.ready ? "good" : "warn"} /> },
                ] : []),
                { key: "status", label: "Status", render: (c) => <StatusBadge value={c.status} /> },
              ]}
            />
          </Panel>
        </>
      )}
    </Workspace>
  );
}
