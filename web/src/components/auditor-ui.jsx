import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Inbox, Lock, RefreshCw, Search } from "lucide-react";
import { api } from "../api";
import { saveDownload } from "../downloads.js";
import { t } from "../i18n.js";
import { LoadingSpinner } from "./LoadingSpinner";

// Shared, read-only building blocks for the Auditor workspaces (School, College, University).

export function errorMessage(error, fallback) {
  const status = error?.response?.status;
  const detail = error?.response?.data?.detail;
  if (status === 401) return t("Your session has expired. Sign in again.");
  if (status === 403) return t("Your role does not have access to this information.");
  if (status === 404) return t("This information is not available for the current institution.");
  if (typeof detail === "string" && detail.trim()) return detail;
  if (!error?.response && error?.message && !/cancel|abort/i.test(error.message)) return t("Unable to reach the server. Check your connection and try again.");
  return t(fallback);
}

const isAbort = (error) => error?.name === "CanceledError" || error?.name === "AbortError" || error?.code === "ERR_CANCELED";

/** Loads several GET endpoints independently so one denied/failed source never blanks the page. */
export function useAuditorResources(resources, scopeKey) {
  const entries = useMemo(() => Object.entries(resources), [JSON.stringify(resources)]);
  const [state, setState] = useState({ data: {}, errors: {}, loading: true, refreshing: false, loadedAt: null });
  const controller = useRef(null);
  const load = useCallback(async (refresh = false) => {
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    setState((s) => ({ ...s, loading: !refresh, refreshing: refresh, ...(refresh ? {} : { data: {}, errors: {} }) }));
    const settled = await Promise.allSettled(entries.map(([, path]) => api.get(path, { signal: abort.signal })));
    if (abort.signal.aborted) return;
    const data = {}, errors = {};
    settled.forEach((result, index) => {
      const [key] = entries[index];
      if (result.status === "fulfilled") data[key] = result.value.data;
      else if (!isAbort(result.reason)) errors[key] = result.reason;
    });
    setState({ data, errors, loading: false, refreshing: false, loadedAt: new Date() });
  }, [entries]);
  useEffect(() => {
    load(false);
    return () => controller.current?.abort();
  }, [load, scopeKey]);
  return { ...state, reload: () => load(true) };
}

export function formatDate(value, withTime = true) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return withTime ? date.toLocaleString() : date.toLocaleDateString();
}

export const today = () => new Date().toISOString().slice(0, 10);
export const riskScore = (finding) => Number(finding.likelihood || 0) * Number(finding.impact || 0);
export const riskBand = (score) => (score >= 15 ? "High" : score >= 8 ? "Medium" : "Low");
export const isOverdue = (finding) => finding.status !== "Closed" && Boolean(finding.due) && finding.due < today();

function csvCell(value) {
  let text = String(value ?? "");
  // Neutralise spreadsheet formula injection from record text.
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

export async function downloadCsv(filename, header, rows) {
  const csv = "\uFEFF" + [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
  return saveDownload(new Blob([csv], { type: "text/csv" }), filename, { mimeType: "text/csv" });
}

export async function downloadFromApi(path, filename) {
  const response = await api.get(path, { responseType: "blob" });
  return saveDownload(response.data, filename, {
    mimeType: "application/pdf",
    expectedToken: response.config?.headers?.Authorization?.replace(/^Bearer /, ""),
  });
}

const EDITION_ACCENT = {
  School: "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
  College: "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
  University: "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
};

export function PageHeader({ edition, role = "Auditor", icon: Icon, title, description, onRefresh, refreshing, loadedAt, children }) {
  return (
    <header className="flex min-w-0 flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 md:flex-row md:items-start md:justify-between dark:border-slate-700 dark:bg-slate-900 college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_span[aria-live]]:text-violet-100!">
      <div className="flex min-w-0 items-start gap-3">
        {Icon && (
          <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${EDITION_ACCENT[edition] || EDITION_ACCENT.College}`}>
            <Icon size={22} aria-hidden="true" />
          </span>
        )}
        <div className="min-w-0">
          <p className="m-0! flex flex-wrap items-center gap-2 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
            {edition && <span>{t(edition)}</span>}
            {edition && <span aria-hidden="true">•</span>}
            <span>{t(role)}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700 normal-case dark:bg-slate-800 dark:text-slate-200">
              <Lock size={11} aria-hidden="true" />
              {t("Read only")}
            </span>
          </p>
          <h1 className="m-0! mt-1! text-xl! leading-tight! font-semibold! text-slate-900 sm:text-2xl! dark:text-slate-50">{t(title)}</h1>
          {description && <p className="m-0! mt-1! max-w-3xl text-sm text-slate-600 dark:text-slate-300">{t(description)}</p>}
        </div>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-2 md:justify-end">
        {loadedAt && (
          <span className="text-xs text-slate-500 dark:text-slate-400" aria-live="polite">
            {t("Updated")} {loadedAt.toLocaleTimeString()}
          </span>
        )}
        {children}
        {onRefresh && (
          <Button onClick={onRefresh} disabled={refreshing} aria-label={t("Refresh")}>
            <RefreshCw size={16} aria-hidden="true" className={refreshing ? "animate-spin motion-reduce:animate-none" : ""} />
            <span>{refreshing ? t("Refreshing…") : t("Refresh")}</span>
          </Button>
        )}
      </div>
    </header>
  );
}

export function Button({ variant = "secondary", className = "", children, ...props }) {
  const look =
    variant === "primary"
      ? "border-transparent! bg-slate-900! text-white! hover:bg-slate-700! dark:bg-slate-100! dark:text-slate-900! dark:hover:bg-white!"
      : "border-slate-300! bg-white! text-slate-800! hover:bg-slate-50! dark:border-slate-600! dark:bg-slate-800! dark:text-slate-100! dark:hover:bg-slate-700!";
  return (
    <button
      type="button"
      className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg! college:rounded-full! border px-3.5! py-2! text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:cursor-not-allowed disabled:opacity-60 ${look} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

const TONES = {
  neutral: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  good: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  warn: "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  bad: "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
  info: "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
};
const STATUS_TONE = {
  Compliant: "good", Verified: "good", Closed: "good", Resolved: "good", Valid: "good", Low: "good",
  Pending: "warn", "In progress": "info", Medium: "warn", Unsealed: "warn",
  Noncompliant: "bad", Rejected: "bad", Open: "bad", High: "bad", Overdue: "bad", Mismatch: "bad",
};

export function StatusBadge({ value, tone }) {
  const label = value ?? "—";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${TONES[tone || STATUS_TONE[label] || "neutral"]}`}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {t(String(label))}
    </span>
  );
}

export function KpiGrid({ children }) {
  return <div className="grid min-w-0 grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">{children}</div>;
}

export function Kpi({ label, value, hint, icon: Icon, tone = "neutral", onClick, actionLabel }) {
  const body = (
    <>
      <span className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-slate-600 dark:text-slate-300">{t(label)}</span>
        {Icon && (
          <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${TONES[tone]}`}>
            <Icon size={18} aria-hidden="true" />
          </span>
        )}
      </span>
      <strong className="text-2xl leading-none font-semibold text-slate-900 tabular-nums dark:text-slate-50">{value ?? "—"}</strong>
      {hint && <span className="text-xs text-slate-500 dark:text-slate-400">{t(hint)}</span>}
    </>
  );
  const shell = "flex min-w-0 flex-col gap-2 rounded-xl college:border-t-4! college:border-t-violet-400! border border-slate-200 bg-white p-4 text-left shadow-sm dark:border-slate-700 dark:bg-slate-900";
  return onClick ? (
    <button type="button" onClick={onClick} className={`${shell} min-h-11 w-full! cursor-pointer items-stretch! justify-start! rounded-xl! border-slate-200! bg-white! p-4! text-left! font-normal! shadow-sm! transition-colors dark:border-slate-700! dark:bg-slate-900! hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-blue-500 dark:hover:border-slate-500`}>
      {actionLabel && <span className="sr-only">{t(actionLabel)}: </span>}
      {body}
    </button>
  ) : (
    <article className={shell}>{body}</article>
  );
}

export function Panel({ title, meta, actions, children }) {
  return (
    <section className="grid min-w-0 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="m-0! text-base! font-semibold! text-slate-900 dark:text-slate-50">{t(title)}</h2>
          {meta && <p className="m-0! text-xs text-slate-500 dark:text-slate-400">{meta}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

export function Alert({ children, onRetry }) {
  return (
    <div role="alert" className="flex min-w-0 flex-wrap items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-200">
      <AlertTriangle size={18} aria-hidden="true" className="shrink-0" />
      <span className="min-w-0 flex-1">{children}</span>
      {onRetry && <Button onClick={onRetry}>{t("Try again")}</Button>}
    </div>
  );
}

export function Notice({ children }) {
  return children ? (
    <p role="status" className="m-0! rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-200">{children}</p>
  ) : null;
}

export function Loading({ label = "Loading audit records…" }) {
  return (
    <div role="status" className="flex min-h-32 items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-300 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">
      <LoadingSpinner />
      {t(label)}
    </div>
  );
}

export function Empty({ title, hint }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center dark:border-slate-700">
      <Inbox size={26} aria-hidden="true" className="text-slate-400" />
      <p className="m-0! font-semibold text-slate-800 dark:text-slate-100">{t(title)}</p>
      {hint && <p className="m-0! max-w-md text-sm text-slate-500 dark:text-slate-400">{t(hint)}</p>}
    </div>
  );
}

export const FIELD = "min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base! font-normal! text-slate-900 sm:text-sm! dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100";

export function Filters({ children }) {
  return <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">{children}</div>;
}

export function SearchField({ value, onChange, label = "Search", placeholder }) {
  return (
    <label className="grid min-w-0 gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
      {t(label)}
      <span className="relative block min-w-0">
        <Search size={16} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
        <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder && t(placeholder)} className={`${FIELD} pl-9!`} />
      </span>
    </label>
  );
}

export function SelectField({ label, value, onChange, options }) {
  return (
    <label className="grid min-w-0 gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
      {t(label)}
      <select value={value} onChange={(e) => onChange(e.target.value)} className={FIELD}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>{t(l)}</option>
        ))}
      </select>
    </label>
  );
}

/** Responsive, paginated table. On phones the shared responsive-tables helper renders rows as labelled cards. */
export function DataTable({ caption, columns, rows, rowKey, pageSize = 10, emptyTitle = "No records found", emptyHint }) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  useEffect(() => setPage(1), [rows.length, pageSize]);
  const current = Math.min(page, pages);
  const visible = rows.slice((current - 1) * pageSize, current * pageSize);
  if (!rows.length) return <Empty title={emptyTitle} hint={emptyHint} />;
  return (
    <div className="grid min-w-0 gap-3">
      <div className="table-scroll max-w-full min-w-0 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">{t(caption)}</caption>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key} scope="col" className="px-3! py-2.5! text-left text-xs! font-semibold tracking-wide whitespace-nowrap uppercase">{t(c.label)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((row, index) => (
              <tr key={rowKey(row, index)} className="align-top">
                {columns.map((c) => (
                  <td key={c.key} className={`px-3! py-3! wrap-anywhere ${c.className || ""}`}>{c.render ? c.render(row) : (row[c.key] ?? "—")}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <nav aria-label={t("Pagination for {{caption}}", { caption: t(caption) })} className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600 dark:text-slate-300">
        <span>
          {t("Showing {{from}}–{{to}} of {{total}}", { from: (current - 1) * pageSize + 1, to: Math.min(current * pageSize, rows.length), total: rows.length })}
        </span>
        {pages > 1 && (
          <span className="flex items-center gap-2">
            <Button onClick={() => setPage(current - 1)} disabled={current <= 1} aria-label={t("Previous page")}>
              <ChevronLeft size={16} aria-hidden="true" />
            </Button>
            <span aria-live="polite">{t("Page {{page}} of {{pages}}", { page: current, pages })}</span>
            <Button onClick={() => setPage(current + 1)} disabled={current >= pages} aria-label={t("Next page")}>
              <ChevronRight size={16} aria-hidden="true" />
            </Button>
          </span>
        )}
      </nav>
    </div>
  );
}

export function Workspace({ className = "", children }) {
  return <div className={`grid min-w-0 gap-4 ${className}`}>{children}</div>;
}
