import React, { useMemo } from "react";
import { ArrowRight, FileWarning, History, ShieldCheck, ShieldX } from "lucide-react";
import { t } from "../i18n.js";
import { Alert, Button, Empty, Loading, Panel, StatusBadge, errorMessage, formatDate, isOverdue, riskBand, riskScore, useAuditorResources } from "./auditor-ui";

// Assurance overview shown beneath the shared role dashboard; complements its KPI cards with
// chain integrity, the riskiest open findings and the latest audit activity.
export default function AuditorDashboard({ scopeKey, onNavigate, pages = [] }) {
  const { data, errors, loading, reload } = useAuditorResources(
    { integrity: "/api/v1/compliance/integrity", findings: "/api/v1/compliance/findings", audit: "/api/v1/audit" },
    scopeKey,
  );
  const priorities = useMemo(() => (data.findings || [])
    .filter((f) => f.status !== "Closed")
    .map((f) => ({ ...f, score: riskScore(f), overdue: isOverdue(f) }))
    .sort((a, b) => Number(b.overdue) - Number(a.overdue) || b.score - a.score)
    .slice(0, 5), [data.findings]);
  const recent = (data.audit || []).slice(0, 6);
  const go = (page) => pages.includes(page) && onNavigate ? () => onNavigate(page) : undefined;
  const link = (page, label) => go(page) && (
    <Button onClick={go(page)}>{t(label)}<ArrowRight size={16} aria-hidden="true" /></Button>
  );
  const integrity = data.integrity;

  if (loading) return <Loading label="Loading assurance overview…" />;
  return (
    <section aria-label={t("Assurance overview")} className="auditor-assurance mt-4 grid min-w-0 gap-4 lg:grid-cols-2">
      <div className="lg:col-span-2">
        {errors.integrity ? <Alert onRetry={reload}>{errorMessage(errors.integrity, "Unable to verify audit integrity.")}</Alert> : integrity && (
          <div className={`flex min-w-0 flex-wrap items-center gap-3 rounded-2xl border p-4 ${integrity.valid ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-100" : "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-100"}`}>
            {integrity.valid ? <ShieldCheck size={22} aria-hidden="true" /> : <ShieldX size={22} aria-hidden="true" />}
            <span className="grid min-w-0 flex-1 gap-0.5">
              <b>{integrity.valid ? t("Audit chain verified") : t("Audit chain mismatch detected")}</b>
              <small>{t("{{sealed}} sealed · {{unsealed}} unsealed events", { sealed: integrity.sealed, unsealed: integrity.unsealed })}</small>
            </span>
            {link("Export Reports", "Reports")}
          </div>
        )}
      </div>
      <Panel title="Priority exceptions" meta={t("Open findings, overdue first, then by risk")} actions={link("Exception Reports", "View all")}>
        {errors.findings ? <Alert onRetry={reload}>{errorMessage(errors.findings, "Unable to load exception reports.")}</Alert>
          : priorities.length ? (
            <ul className="m-0! grid list-none gap-2 p-0!">
              {priorities.map((f) => (
                <li key={f.id} className="flex min-w-0 flex-wrap items-start justify-between gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                  <span className="grid min-w-0 flex-1 gap-0.5">
                    <span className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-50"><FileWarning size={16} aria-hidden="true" className="shrink-0 text-slate-500" />{f.title}</span>
                    <small className="text-slate-500 dark:text-slate-400">{t("Owner {{owner}} · due {{due}}", { owner: f.owner, due: formatDate(f.due, false) })}</small>
                  </span>
                  <span className="flex flex-wrap gap-1.5">
                    {f.overdue && <StatusBadge value="Overdue" />}
                    <StatusBadge value={riskBand(f.score)} />
                  </span>
                </li>
              ))}
            </ul>
          ) : <Empty title="No open exceptions" hint="All recorded findings are closed." />}
      </Panel>
      <Panel title="Recent audit activity" meta={t("Latest events in this institution")} actions={link("Audit Trail", "Open audit trail")}>
        {errors.audit ? <Alert onRetry={reload}>{errorMessage(errors.audit, "Unable to load the audit trail.")}</Alert>
          : recent.length ? (
            <ol className="m-0! grid list-none gap-2 p-0!">
              {recent.map((e) => (
                <li key={e.id} className="flex min-w-0 items-start gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                  <History size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-slate-500" />
                  <span className="grid min-w-0 flex-1 gap-0.5 [overflow-wrap:anywhere]">
                    <span className="text-sm text-slate-900 dark:text-slate-50"><code className="font-mono text-xs font-semibold">{e.action}</code> · {e.resource}</span>
                    <small className="text-slate-500 dark:text-slate-400">{e.actor} · {formatDate(e.created_at)}</small>
                  </span>
                </li>
              ))}
            </ol>
          ) : <Empty title="No audit events yet" />}
      </Panel>
    </section>
  );
}
