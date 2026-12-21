import React, { useMemo, useState } from "react";
import { CircleCheck, Clock3, Download, FileCheck2, FileX2 } from "lucide-react";
import { t } from "../i18n.js";
import {
  Alert, Button, DataTable, Filters, Kpi, KpiGrid, Loading, Notice, PageHeader, Panel, SearchField, SelectField, StatusBadge, Workspace,
  downloadFromApi, errorMessage, useAuditorResources,
} from "./auditor-ui";

export default function AuditorEvidence({ edition, scopeKey }) {
  const { data, errors, loading, refreshing, loadedAt, reload } = useAuditorResources(
    { evidence: "/api/v1/compliance/evidence", controls: "/api/v1/compliance/controls" },
    scopeKey,
  );
  const [query, setQuery] = useState(""), [status, setStatus] = useState("ALL"), [control, setControl] = useState("ALL");
  const [busy, setBusy] = useState(null), [message, setMessage] = useState("");
  const controls = data.controls || [];
  const controlNames = useMemo(() => Object.fromEntries(controls.map((c) => [c.id, `${c.code} · ${c.title}`])), [controls]);
  const evidence = data.evidence || [];
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return evidence.filter((e) =>
      (status === "ALL" || e.status === status) &&
      (control === "ALL" || String(e.control_id) === control) &&
      (!q || [e.id, e.name, e.digest, e.review, controlNames[e.control_id]].some((v) => String(v ?? "").toLowerCase().includes(q))));
  }, [evidence, query, status, control, controlNames]);
  const count = (s) => evidence.filter((e) => e.status === s).length;

  async function download(item) {
    if (busy) return;
    setBusy(item.id); setMessage("");
    try {
      await downloadFromApi(`/api/v1/compliance/evidence/${item.id}/download`, `evidence-${item.id}.pdf`);
      setMessage(t("Downloaded {{name}}", { name: item.name }));
    } catch (error) {
      setMessage(error?.response ? errorMessage(error, "Download failed.") : error?.message || t("Download failed."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Workspace className="auditor-evidence">
      <PageHeader edition={edition} icon={FileCheck2} title="Evidence" description="Evidence register with SHA-256 integrity digests and independent review outcomes. Files download as sealed PDFs." onRefresh={reload} refreshing={refreshing} loadedAt={loadedAt} />
      {loading ? <Loading /> : errors.evidence ? <Alert onRetry={reload}>{errorMessage(errors.evidence, "Unable to load evidence.")}</Alert> : (
        <>
          <KpiGrid>
            <Kpi label="Evidence files" value={evidence.length} hint={t("Linked to {{count}} controls", { count: new Set(evidence.map((e) => e.control_id)).size })} icon={FileCheck2} tone="info" />
            <Kpi label="Verified" value={count("Verified")} hint="Independently reviewed" icon={CircleCheck} tone="good" />
            <Kpi label="Pending review" value={count("Pending")} hint="Awaiting independent reviewer" icon={Clock3} tone="warn" />
            <Kpi label="Rejected" value={count("Rejected")} hint="Failed review" icon={FileX2} tone="bad" />
          </KpiGrid>
          <Notice>{message}</Notice>
          <Panel title="Evidence register" meta={t("{{count}} files shown", { count: filtered.length })}>
            <Filters>
              <SearchField value={query} onChange={setQuery} placeholder="Document, digest, control or review note" />
              <SelectField label="Review status" value={status} onChange={setStatus} options={[["ALL", "All statuses"], ["Verified", "Verified"], ["Pending", "Pending"], ["Rejected", "Rejected"]]} />
              <SelectField label="Control" value={control} onChange={setControl} options={[["ALL", "All controls"], ...controls.map((c) => [String(c.id), `${c.code} · ${c.title}`])]} />
            </Filters>
            <DataTable
              caption="Evidence register"
              rowKey={(e) => e.id}
              rows={filtered}
              emptyTitle={evidence.length ? "No evidence matches these filters" : "No evidence uploaded yet"}
              emptyHint={evidence.length ? "Clear the search or filters to see all evidence." : "Evidence uploaded by the Institution Admin will appear here."}
              columns={[
                { key: "name", label: "Document", render: (e) => <span className="grid gap-0.5"><b>{e.name}</b><small className="text-slate-500 dark:text-slate-400">#{e.id}</small></span> },
                { key: "control", label: "Control", render: (e) => controlNames[e.control_id] || t("Control #{{id}}", { id: e.control_id }) },
                { key: "digest", label: "SHA-256", render: (e) => <code title={e.digest} className="font-mono text-xs">{e.digest ? `${e.digest.slice(0, 12)}…${e.digest.slice(-6)}` : "—"}</code> },
                { key: "status", label: "Review", render: (e) => <StatusBadge value={e.status} /> },
                { key: "review", label: "Review notes", className: "min-w-48", render: (e) => e.review || "—" },
                { key: "action", label: "File", render: (e) => (
                  <Button onClick={() => download(e)} disabled={busy !== null} aria-label={t("Download {{name}}", { name: e.name })}>
                    <Download size={16} aria-hidden="true" />{busy === e.id ? t("Downloading…") : t("Download")}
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
