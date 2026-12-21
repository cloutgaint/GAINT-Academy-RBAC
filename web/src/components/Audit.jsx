import React, { useMemo, useState } from "react";
import { Activity, CalendarClock, Download, History, ShieldCheck, ShieldX, UsersRound } from "lucide-react";
import { t } from "../i18n.js";
import {
  Alert, Button, DataTable, Filters, Kpi, KpiGrid, Loading, Notice, PageHeader, Panel, SearchField, SelectField, Workspace,
  FIELD, downloadCsv, errorMessage, formatDate, today, useAuditorResources,
} from "./auditor-ui";

const dayOf = (value) => {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-CA");
};

export default function Audit({ edition, role = "Auditor", scopeKey }) {
  const { data, errors, loading, refreshing, loadedAt, reload } = useAuditorResources(
    { events: "/api/v1/audit", integrity: "/api/v1/compliance/integrity" },
    scopeKey,
  );
  const [query, setQuery] = useState(""), [action, setAction] = useState("ALL"), [actor, setActor] = useState("ALL"), [from, setFrom] = useState(""), [to, setTo] = useState("");
  const [message, setMessage] = useState("");
  const events = data.events || [];
  const actions = useMemo(() => [...new Set(events.map((e) => e.action).filter(Boolean))].sort(), [events]);
  const actors = useMemo(() => [...new Set(events.map((e) => e.actor).filter(Boolean))].sort(), [events]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return events.filter((e) => {
      const day = dayOf(e.created_at);
      return (action === "ALL" || e.action === action) &&
        (actor === "ALL" || e.actor === actor) &&
        (!from || day >= from) && (!to || day <= to) &&
        (!q || [e.actor, e.action, e.resource, e.details].some((v) => String(v || "").toLowerCase().includes(q)));
    });
  }, [events, query, action, actor, from, to]);
  const todayKey = today();
  const integrity = data.integrity;
  const filtersActive = query || action !== "ALL" || actor !== "ALL" || from || to;

  async function exportVisible() {
    setMessage("");
    try {
      await downloadCsv(`audit-trail-${todayKey}.csv`, ["ID", "Actor", "Action", "Resource", "Details", "Time"], filtered.map((e) => [e.id, e.actor, e.action, e.resource, e.details, e.created_at]));
      setMessage(t("Exported {{count}} audit events.", { count: filtered.length }));
    } catch (error) {
      setMessage(error?.message || t("Export failed."));
    }
  }

  return (
    <Workspace className="audit-workspace">
      <PageHeader
        edition={edition}
        role={role}
        icon={History}
        title="Audit Trail"
        description="Privileged and safety-sensitive access history for the current institution (latest 200 events)."
        onRefresh={reload}
        refreshing={refreshing}
        loadedAt={loadedAt}
      >
        {!loading && !errors.events && (
          <Button onClick={exportVisible} disabled={!filtered.length}>
            <Download size={16} aria-hidden="true" />{t("Export CSV")}
          </Button>
        )}
      </PageHeader>
      {loading ? <Loading /> : errors.events ? <Alert onRetry={reload}>{errorMessage(errors.events, "Unable to load the audit trail.")}</Alert> : (
        <>
          <KpiGrid>
            <Kpi label="Events loaded" value={events.length} hint="Most recent first" icon={Activity} tone="info" />
            <Kpi label="Events today" value={events.filter((e) => dayOf(e.created_at) === dayOf(new Date())).length} hint="Local date" icon={CalendarClock} tone="neutral" />
            <Kpi label="Distinct actors" value={actors.length} hint={t("{{count}} action types", { count: actions.length })} icon={UsersRound} tone="neutral" />
            <Kpi
              label="Chain integrity"
              value={integrity ? (integrity.valid ? t("Valid") : t("Mismatch")) : "—"}
              hint={integrity ? t("{{sealed}} sealed · {{unsealed}} unsealed", { sealed: integrity.sealed, unsealed: integrity.unsealed }) : "Integrity check unavailable"}
              icon={integrity && !integrity.valid ? ShieldX : ShieldCheck}
              tone={integrity ? (integrity.valid ? "good" : "bad") : "neutral"}
            />
          </KpiGrid>
          {integrity && !integrity.valid && (
            <Alert>{t("Sealed audit events do not match the hash chain: {{ids}}", { ids: (integrity.mismatched_ids || []).join(", ") })}</Alert>
          )}
          <Notice>{message}</Notice>
          <Panel
            title="Audit events"
            meta={t("{{count}} events shown", { count: filtered.length })}
            actions={filtersActive ? <Button onClick={() => { setQuery(""); setAction("ALL"); setActor("ALL"); setFrom(""); setTo(""); }}>{t("Clear filters")}</Button> : null}
          >
            <Filters>
              <SearchField value={query} onChange={setQuery} placeholder="Actor, action, resource or details" />
              <SelectField label="Action" value={action} onChange={setAction} options={[["ALL", "All actions"], ...actions.map((a) => [a, a])]} />
              <SelectField label="Actor" value={actor} onChange={setActor} options={[["ALL", "All actors"], ...actors.map((a) => [a, a])]} />
              <div className="grid min-w-0 grid-cols-2 gap-2">
                <label className="grid min-w-0 gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {t("From")}
                  <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={`${FIELD} px-2!`} />
                </label>
                <label className="grid min-w-0 gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {t("To")}
                  <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={`${FIELD} px-2!`} />
                </label>
              </div>
            </Filters>
            <DataTable
              caption="Audit events"
              pageSize={15}
              rowKey={(e) => e.id}
              rows={filtered}
              emptyTitle={events.length ? "No events match these filters" : "No audit events yet"}
              emptyHint={events.length ? "Clear the filters to see all loaded events." : "Privileged actions in this institution will be recorded here."}
              columns={[
                { key: "created_at", label: "Time", className: "whitespace-nowrap", render: (e) => formatDate(e.created_at) },
                { key: "actor", label: "Actor" },
                { key: "action", label: "Action", render: (e) => <code className="font-mono text-xs font-semibold">{e.action}</code> },
                { key: "resource", label: "Resource" },
                { key: "details", label: "Details", className: "min-w-48", render: (e) => e.details || "—" },
              ]}
            />
          </Panel>
        </>
      )}
    </Workspace>
  );
}
