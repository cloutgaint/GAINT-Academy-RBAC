import React, { useState } from "react";
import { Download, FileDown, FileSpreadsheet, FileText, Fingerprint, ShieldCheck, ShieldX } from "lucide-react";
import { t } from "../i18n.js";
import {
  Alert, Button, DataTable, Kpi, KpiGrid, Loading, Notice, PageHeader, Panel, StatusBadge, Workspace,
  downloadCsv, downloadFromApi, errorMessage, isOverdue, riskScore, today, useAuditorResources,
} from "./auditor-ui";

const ROOT = "/api/v1/compliance";

export default function AuditorExportReports({ edition, scopeKey }) {
  const { data, errors, loading, refreshing, loadedAt, reload } = useAuditorResources(
    { controls: ROOT + "/controls", findings: ROOT + "/findings", evidence: ROOT + "/evidence", integrity: ROOT + "/integrity", audit: "/api/v1/audit" },
    scopeKey,
  );
  const [busy, setBusy] = useState(null), [message, setMessage] = useState("");
  const stamp = today();
  const reports = [
    {
      key: "csv-controls", name: "Compliance checklist", format: "CSV", source: "controls",
      description: "Every control with framework, requirement and current status.",
      run: () => downloadCsv(`compliance-controls-${stamp}.csv`, ["ID", "Code", "Control", "Framework", "Requirement", "Status"],
        data.controls.map((c) => [c.id, c.code, c.title, c.framework, c.requirement, c.status])),
    },
    {
      key: "csv-findings", name: "Exception register", format: "CSV", source: "findings",
      description: "Findings with risk score, owner, due date, overdue flag and corrective action.",
      run: () => downloadCsv(`exception-register-${stamp}.csv`, ["ID", "Control ID", "Finding", "Description", "Likelihood", "Impact", "Risk score", "Owner", "Due", "Overdue", "Corrective action", "Status", "Resolution"],
        data.findings.map((f) => [f.id, f.control_id, f.title, f.description, f.likelihood, f.impact, riskScore(f), f.owner, f.due, isOverdue(f) ? "Yes" : "No", f.corrective_action, f.status, f.resolution])),
    },
    {
      key: "csv-evidence", name: "Evidence register", format: "CSV", source: "evidence",
      description: "Evidence metadata with SHA-256 digests and review outcomes (no file contents).",
      run: () => downloadCsv(`evidence-register-${stamp}.csv`, ["ID", "Control ID", "Document", "SHA-256", "Review status", "Review notes"],
        data.evidence.map((e) => [e.id, e.control_id, e.name, e.digest, e.status, e.review])),
    },
    {
      key: "csv-audit", name: "Audit trail extract", format: "CSV", source: "audit",
      description: "Most recent 200 audit events for the current institution.",
      run: () => downloadCsv(`audit-trail-${stamp}.csv`, ["ID", "Actor", "Action", "Resource", "Details", "Time"],
        data.audit.map((a) => [a.id, a.actor, a.action, a.resource, a.details, a.created_at])),
    },
  ].map((r) => ({ ...r, records: data[r.source]?.length, ready: Array.isArray(data[r.source]) }));

  async function run(key, action, label) {
    if (busy) return;
    setBusy(key); setMessage("");
    try {
      await action();
      setMessage(t("{{name}} downloaded.", { name: t(label) }));
    } catch (error) {
      setMessage(error?.response ? errorMessage(error, "Export failed.") : error?.message || t("Export failed."));
    } finally {
      setBusy(null);
    }
  }

  const integrity = data.integrity;
  const ready = reports.filter((r) => r.ready).length;

  return (
    <Workspace className="auditor-export-reports">
      <PageHeader edition={edition} icon={FileDown} title="Export Reports" description="Download formal compliance reports and registers for the current institution. Exports are read-only snapshots." onRefresh={reload} refreshing={refreshing} loadedAt={loadedAt} />
      {loading ? <Loading /> : (
        <>
          <KpiGrid>
            <Kpi label="Available exports" value={`${ready + 1}/${reports.length + 1}`} hint="Including the formal PDF report" icon={FileDown} tone="info" />
            <Kpi label="Audit chain" value={integrity ? (integrity.valid ? t("Valid") : t("Mismatch")) : "—"} hint={integrity ? t("{{count}} mismatched events", { count: integrity.mismatched_ids?.length || 0 }) : "Integrity check unavailable"} icon={integrity && !integrity.valid ? ShieldX : ShieldCheck} tone={integrity ? (integrity.valid ? "good" : "bad") : "neutral"} />
            <Kpi label="Sealed events" value={integrity?.sealed ?? "—"} hint="Hash-chained and sealed" icon={Fingerprint} tone="good" />
            <Kpi label="Unsealed events" value={integrity?.unsealed ?? "—"} hint="Awaiting seal by Institution Admin" icon={Fingerprint} tone={integrity?.unsealed ? "warn" : "neutral"} />
          </KpiGrid>
          {errors.integrity && <Alert onRetry={reload}>{errorMessage(errors.integrity, "Unable to verify audit integrity.")}</Alert>}
          {integrity?.head && (
            <p className="m-0! min-w-0 text-xs text-slate-500 [overflow-wrap:anywhere] dark:text-slate-400">
              {t("Chain head")}: <code className="font-mono">{integrity.head}</code>
            </p>
          )}
          <Notice>{message}</Notice>
          <Panel title="Formal compliance report" meta={t("Internal assessment; not a certification.")}>
            <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700">
              <span className="flex min-w-0 items-start gap-3">
                <FileText size={22} aria-hidden="true" className="mt-0.5 shrink-0 text-slate-500" />
                <span className="grid min-w-0 gap-0.5">
                  <b className="text-slate-900 dark:text-slate-50">{t("Compliance report (PDF)")}</b>
                  <small className="text-slate-500 dark:text-slate-400">{t("Generated by the server from all controls and findings in this institution.")}</small>
                </span>
              </span>
              <Button variant="primary" disabled={busy !== null} onClick={() => run("pdf", () => downloadFromApi(ROOT + "/report.pdf", `compliance-report-${stamp}.pdf`), "Compliance report")}>
                <Download size={16} aria-hidden="true" />{busy === "pdf" ? t("Preparing…") : t("Download compliance PDF")}
              </Button>
            </div>
          </Panel>
          <Panel title="Registers" meta={t("CSV exports reflect the data currently loaded on this page.")}>
            <DataTable
              caption="Report registers"
              rowKey={(r) => r.key}
              rows={reports}
              columns={[
                { key: "name", label: "Report", className: "min-w-48", render: (r) => <span className="flex items-start gap-2"><FileSpreadsheet size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-slate-500" /><span className="grid gap-0.5"><b>{t(r.name)}</b><small className="text-slate-500 dark:text-slate-400">{t(r.description)}</small></span></span> },
                { key: "format", label: "Format" },
                { key: "records", label: "Records", render: (r) => <span className="tabular-nums">{r.records ?? "—"}</span> },
                { key: "status", label: "Status", render: (r) => <StatusBadge value={r.ready ? (r.records ? "Ready" : "Empty") : "Unavailable"} tone={r.ready ? (r.records ? "good" : "neutral") : "bad"} /> },
                { key: "action", label: "Export", render: (r) => (
                  <Button disabled={!r.ready || !r.records || busy !== null} onClick={() => run(r.key, r.run, r.name)} aria-label={`${t("Export CSV")}: ${t(r.name)}`}>
                    <Download size={16} aria-hidden="true" />{busy === r.key ? t("Exporting…") : t("Export CSV")}
                  </Button>
                ) },
              ]}
            />
          </Panel>
        </>
      )}
    </Workspace>
  );
}
