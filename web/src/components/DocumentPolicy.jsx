import React, { useEffect, useState } from "react";
import { CalendarClock } from "lucide-react";
import { api } from "../api";
import { t } from "../i18n.js";
import { Alert, Button, FIELD, Notice, Panel } from "./auditor-ui.jsx";

// Institution Admin only: GET/PUT /api/v1/identity-documents/policy.
// Limits mirror the backend PolicyIn model.
const LIMITS = {
  reminder_days: { min: 1, max: 90, label: "Expiry reminder window (days)" },
  retention_days: { min: 30, max: 3650, label: "Document retention (days)" },
};

export default function DocumentPolicy({ onLoaded }) {
  const [policy, setPolicy] = useState(null);
  const [draft, setDraft] = useState({ reminder_days: "", retention_days: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function apply(data) {
    setPolicy(data);
    setDraft({
      reminder_days: String(data.reminder_days),
      retention_days: String(data.retention_days),
    });
    onLoaded?.(data);
  }

  async function load() {
    setError("");
    try {
      apply((await api.get("/api/v1/identity-documents/policy")).data);
    } catch (failed) {
      const detail = failed?.response?.data?.detail;
      setError(
        t(
          typeof detail === "string"
            ? detail
            : "Unable to load document policy",
        ),
      );
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const body = {
        reminder_days: Number(draft.reminder_days),
        retention_days: Number(draft.retention_days),
      };
      apply((await api.put("/api/v1/identity-documents/policy", body)).data);
      setNotice(t("Document policy saved"));
    } catch (failed) {
      const detail = failed?.response?.data?.detail;
      setError(
        t(
          typeof detail === "string"
            ? detail
            : "Unable to save document policy",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  const changed =
    policy &&
    (Number(draft.reminder_days) !== policy.reminder_days ||
      Number(draft.retention_days) !== policy.retention_days);

  return (
    <Panel
      title="Document policy"
      meta={t("Applies to every document in this institution")}
    >
      {error && <Alert onRetry={policy ? undefined : load}>{error}</Alert>}
      <Notice>{notice}</Notice>
      {policy && (
        <form className="grid min-w-0 gap-3 sm:grid-cols-2" onSubmit={save}>
          {Object.entries(LIMITS).map(([key, limit]) => (
            <label
              key={key}
              className="grid min-w-0 gap-1 text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              {t(limit.label)}
              <input
                className={FIELD}
                required
                type="number"
                inputMode="numeric"
                min={limit.min}
                max={limit.max}
                step={1}
                value={draft[key]}
                onChange={(event) =>
                  setDraft({ ...draft, [key]: event.target.value })
                }
              />
              <small className="text-xs font-normal text-slate-500 dark:text-slate-400">
                {t("{{min}}–{{max}} days", { min: limit.min, max: limit.max })}
              </small>
            </label>
          ))}
          <div className="flex flex-wrap justify-end gap-2 sm:col-span-2">
            <Button disabled={busy || !changed} onClick={() => apply(policy)}>
              {t("Discard changes")}
            </Button>
            <Button type="submit" variant="primary" disabled={busy || !changed}>
              <CalendarClock size={16} aria-hidden="true" />
              {t("Save policy")}
            </Button>
          </div>
        </form>
      )}
    </Panel>
  );
}
