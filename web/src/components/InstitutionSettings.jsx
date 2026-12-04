import React, { useEffect, useMemo, useState } from "react";
import { api } from "../api";

const detail = (e) =>
  typeof e?.response?.data?.detail === "string"
    ? e.response.data.detail
    : "Request failed";
const KINDS = ["School", "College", "University"];
const MAX_LOGO = 150 * 1024;

function useRunner() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  async function run(fn, ok) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await fn();
      if (ok) setNotice(ok);
    } catch (e) {
      setError(detail(e));
    } finally {
      setBusy(false);
    }
  }
  const messages = (
    <>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="success-message" role="status">
          {notice}
        </p>
      )}
    </>
  );
  return { busy, run, messages };
}

function Profile({ institution, onChange }) {
  const { busy, run, messages } = useRunner();
  const [form, setForm] = useState({
    name: "",
    kind: "School",
    academic_year: "",
    address: "",
  });
  useEffect(() => {
    if (institution)
      setForm({
        name: institution.name || "",
        kind: institution.kind || "School",
        academic_year: institution.academic_year || "",
        address: institution.address || "",
      });
  }, [institution]);
  return (
    <section className="panel settings-section" aria-labelledby="inst-profile">
      <h2 id="inst-profile">Institution profile</h2>
      {messages}
      <form
        className="record-form form-grid"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            const r = await api.put("/api/v1/institutions/current", form);
            onChange({ ...institution, ...r.data });
          }, "Institution saved");
        }}
      >
        <label>
          Institution name
          <input
            required
            maxLength={180}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </label>
        <label>
          Institution type
          <select
            value={form.kind}
            onChange={(e) => setForm({ ...form, kind: e.target.value })}
          >
            {KINDS.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          Academic year
          <input
            maxLength={20}
            placeholder="2026-27"
            value={form.academic_year}
            onChange={(e) =>
              setForm({ ...form, academic_year: e.target.value })
            }
          />
        </label>
        <label>
          Address
          <input
            maxLength={250}
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
        </label>
        <div className="form-actions">
          <button className="primary" disabled={busy}>
            Save institution
          </button>
        </div>
      </form>
    </section>
  );
}

function Onboarding({ revision, onChanged }) {
  const { busy, run, messages } = useRunner();
  const [data, setData] = useState(null);
  const load = () =>
    api
      .get("/api/v1/institutions/current/onboarding")
      .then((r) => setData(r.data));
  useEffect(() => {
    load().catch(() => {});
  }, [revision]);
  if (!data) return null;
  const done = data.steps.filter((s) => s.done).length;
  return (
    <section
      className="panel settings-section"
      aria-labelledby="inst-onboarding"
    >
      <h2 id="inst-onboarding">
        Onboarding{" "}
        <span
          className={`module-status ${data.status === "Active" ? "active" : "pending"}`}
        >
          {data.status}
        </span>
      </h2>
      {messages}
      <p>
        {done} of {data.steps.length} steps complete.
      </p>
      <ol className="checklist">
        {data.steps.map((s) => (
          <li key={s.key} className={s.done ? "done" : ""}>
            <span aria-hidden="true">{s.done ? "✓" : "○"}</span> {s.label}
            {!s.required && <small> (optional)</small>}
            <span className="sr-only">
              {s.done ? " — complete" : " — not complete"}
            </span>
          </li>
        ))}
      </ol>
      {data.status !== "Active" && (
        <button
          className="primary"
          disabled={busy}
          onClick={() =>
            run(async () => {
              await api.post(
                "/api/v1/institutions/current/onboarding/complete",
              );
              await load();
              onChanged?.();
            }, "Institution activated")
          }
        >
          Activate institution
        </button>
      )}
    </section>
  );
}

function Campuses({ revision, onChanged }) {
  const { busy, run, messages } = useRunner();
  const [rows, setRows] = useState([]),
    [code, setCode] = useState(""),
    [name, setName] = useState(""),
    [edits, setEdits] = useState({});
  const load = async () => {
    const r = await api.get("/api/v1/campuses");
    setRows(r.data);
    setEdits(Object.fromEntries(r.data.map((c) => [c.campus_code, c.name])));
  };
  useEffect(() => {
    load().catch(() => {});
  }, [revision]);
  return (
    <section className="panel settings-section" aria-labelledby="inst-campuses">
      <h2 id="inst-campuses">Campus master</h2>
      {messages}
      <ul className="plain-list">
        {rows.map((c) => (
          <li key={c.campus_code} className="row-form">
            <label>
              <span>Campus {c.campus_code} name</span>
              <input
                value={edits[c.campus_code] ?? ""}
                onChange={(e) =>
                  setEdits({ ...edits, [c.campus_code]: e.target.value })
                }
              />
            </label>
            <button
              disabled={
                busy ||
                !edits[c.campus_code]?.trim() ||
                edits[c.campus_code] === c.name
              }
              onClick={() =>
                run(async () => {
                  await api.put(`/api/v1/campuses/${c.campus_code}`, {
                    name: edits[c.campus_code],
                  });
                  await load();
                }, "Campus renamed")
              }
            >
              Rename
            </button>
          </li>
        ))}
      </ul>
      {!rows.length && <p>No campuses configured yet.</p>}
      <form
        className="record-form form-grid"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await api.post("/api/v1/campuses", {
              campus_code: Number(code),
              name,
            });
            setCode("");
            setName("");
            await load();
            onChanged?.();
          }, "Campus created");
        }}
      >
        <label>
          Campus code
          <input
            type="number"
            inputMode="numeric"
            min="1"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </label>
        <label>
          Campus name
          <input
            required
            maxLength={180}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div className="form-actions">
          <button className="primary" disabled={busy}>
            Add campus
          </button>
        </div>
      </form>
    </section>
  );
}

function Hierarchy({ revision, onChanged }) {
  const { busy, run, messages } = useRunner();
  const [data, setData] = useState({ levels: [], nodes: [], kind: null }),
    [campuses, setCampuses] = useState([]),
    [campus, setCampus] = useState("1");
  const [form, setForm] = useState({ parent_id: "", code: "", name: "" });
  const load = async () => {
    const [h, c] = await Promise.all([
      api.get("/api/v1/hierarchy"),
      api.get("/api/v1/campuses"),
    ]);
    setData(h.data);
    setCampuses(c.data);
    if (c.data.length && !c.data.some((x) => String(x.campus_code) === campus))
      setCampus(String(c.data[0].campus_code));
  };
  useEffect(() => {
    load().catch(() => {});
  }, [revision]);
  const nodes = data.nodes.filter((n) => String(n.campus_id) === campus);
  const byParent = useMemo(() => {
    const m = {};
    nodes.forEach((n) => {
      (m[n.parent_id ?? "root"] ??= []).push(n);
    });
    return m;
  }, [nodes]);
  const parent = nodes.find((n) => String(n.id) === form.parent_id);
  const level = parent
    ? data.levels[data.levels.indexOf(parent.level) + 1]
    : data.levels[0];
  const parents = nodes.filter(
    (n) => data.levels.indexOf(n.level) < data.levels.length - 1,
  );
  function tree(pid) {
    const list = byParent[pid] || [];
    if (!list.length) return null;
    return (
      <ul className="tree">
        {list.map((n) => (
          <li key={n.id}>
            <span className="tree-node">
              <span className="tree-level">{n.level}</span> <b>{n.name}</b>{" "}
              <small>{n.code}</small>
              <button
                className="table-action danger"
                disabled={busy}
                aria-label={`Remove ${n.level} ${n.name}`}
                onClick={() => {
                  if (window.confirm(`Remove ${n.level} ${n.name}?`))
                    run(async () => {
                      await api.delete(`/api/v1/hierarchy/nodes/${n.id}`);
                      await load();
                      onChanged?.();
                    }, "Removed");
                }}
              >
                Remove
              </button>
            </span>
            {tree(n.id)}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <section
      className="panel settings-section"
      aria-labelledby="inst-hierarchy"
    >
      <h2 id="inst-hierarchy">Academic hierarchy</h2>
      {messages}
      {!data.kind ? (
        <p>
          Save the institution type first. Schools, colleges and universities
          use different structures.
        </p>
      ) : (
        <>
          <p>
            <b>{data.kind}</b> structure: {data.levels.join(" → ")}. Academic
            groups are placed at the {data.levels.at(-1)} level from the
            Academics page.
          </p>
          <label>
            Campus
            <select
              value={campus}
              onChange={(e) => {
                setCampus(e.target.value);
                setForm({ ...form, parent_id: "" });
              }}
            >
              {(campuses.length
                ? campuses
                : [{ campus_code: 1, name: "Campus 1" }]
              ).map((c) => (
                <option key={c.campus_code} value={c.campus_code}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <div className="tree-wrap">
            {tree("root") || (
              <p>No {data.levels[0]} created on this campus yet.</p>
            )}
          </div>
          <form
            className="record-form form-grid"
            onSubmit={(e) => {
              e.preventDefault();
              run(async () => {
                await api.post("/api/v1/hierarchy/nodes", {
                  campus_id: Number(campus),
                  parent_id: form.parent_id ? Number(form.parent_id) : null,
                  level,
                  code: form.code,
                  name: form.name,
                });
                setForm({ ...form, code: "", name: "" });
                await load();
                onChanged?.();
              }, `${level} added`);
            }}
          >
            <label>
              Parent
              <select
                value={form.parent_id}
                onChange={(e) =>
                  setForm({ ...form, parent_id: e.target.value })
                }
              >
                <option value="">Top level ({data.levels[0]})</option>
                {parents.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.level}: {n.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Level
              <input readOnly value={level || ""} />
            </label>
            <label>
              Code
              <input
                required
                maxLength={80}
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
              />
            </label>
            <label>
              Name
              <input
                required
                maxLength={180}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
            <div className="form-actions">
              <button className="primary" disabled={busy || !level}>
                Add {level || "node"}
              </button>
            </div>
          </form>
        </>
      )}
    </section>
  );
}

function Branding({ onBrandingChange, revision, onChanged }) {
  const { busy, run, messages } = useRunner();
  const [form, setForm] = useState(null);
  useEffect(() => {
    api
      .get("/api/v1/institutions/current/branding")
      .then((r) => setForm(r.data))
      .catch(() => {});
  }, [revision]);
  if (!form) return null;
  function pick(file) {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      run(async () => {
        throw {
          response: { data: { detail: "Use a PNG, JPEG or WebP logo" } },
        };
      });
      return;
    }
    if (file.size > MAX_LOGO) {
      run(async () => {
        throw {
          response: { data: { detail: "Logo must be 150 KB or smaller" } },
        };
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () =>
      setForm((f) => ({ ...f, logo_data_url: String(reader.result) }));
    reader.readAsDataURL(file);
  }
  const color = (k) => (
    <label key={k}>
      {k === "primary_color" ? "Primary colour" : "Accent colour"}
      <span className="color-field">
        <input
          type="color"
          aria-label={`${k === "primary_color" ? "Primary" : "Accent"} colour picker`}
          value={form[k]}
          onChange={(e) => setForm({ ...form, [k]: e.target.value })}
        />
        <input
          pattern="#[0-9a-fA-F]{6}"
          value={form[k]}
          onChange={(e) => setForm({ ...form, [k]: e.target.value })}
        />
      </span>
    </label>
  );
  return (
    <section className="panel settings-section" aria-labelledby="inst-branding">
      <h2 id="inst-branding">Branding</h2>
      {messages}
      <form
        className="record-form form-grid"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            const r = await api.put("/api/v1/institutions/current/branding", {
              display_name: form.display_name,
              tagline: form.tagline,
              primary_color: form.primary_color,
              accent_color: form.accent_color,
              logo_data_url: form.logo_data_url,
            });
            setForm(r.data);
            onBrandingChange?.(r.data);
            onChanged?.();
          }, "Branding saved");
        }}
      >
        <label>
          Display name
          <input
            maxLength={180}
            value={form.display_name}
            onChange={(e) => setForm({ ...form, display_name: e.target.value })}
          />
        </label>
        <label>
          Tagline
          <input
            maxLength={180}
            value={form.tagline}
            onChange={(e) => setForm({ ...form, tagline: e.target.value })}
          />
        </label>
        {color("primary_color")}
        {color("accent_color")}
        <label>
          Logo (PNG, JPEG or WebP, max 150 KB)
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => pick(e.target.files?.[0])}
          />
        </label>
        <div
          className="brand-preview"
          style={{
            "--preview-primary": form.primary_color,
            "--preview-accent": form.accent_color,
          }}
          aria-label="Branding preview"
        >
          {form.logo_data_url ? (
            <img src={form.logo_data_url} alt="Institution logo preview" />
          ) : (
            <span className="mini-mark preview-mark" aria-hidden="true">
              {(form.display_name || "G")[0]}
            </span>
          )}
          <div>
            <b>{form.display_name || "Institution"}</b>
            <small>{form.tagline}</small>
          </div>
          <span className="preview-button">Primary action</span>
        </div>
        <div className="form-actions">
          <button className="primary" disabled={busy}>
            Save branding
          </button>
          {form.logo_data_url && (
            <button
              type="button"
              className="secondary"
              onClick={() => setForm({ ...form, logo_data_url: "" })}
            >
              Remove logo
            </button>
          )}
        </div>
      </form>
    </section>
  );
}

function NewInstitution({ onSwitch }) {
  const { busy, run, messages } = useRunner();
  const [form, setForm] = useState({
      name: "",
      kind: "School",
      academic_year: "",
      address: "",
      campus_name: "Main campus",
    }),
    [created, setCreated] = useState(null);
  return (
    <section className="panel settings-section" aria-labelledby="inst-new">
      <h2 id="inst-new">Onboard another institution</h2>
      {messages}
      <p>
        Creates a separate institution with its own data. You become its
        administrator; it stays in onboarding until activated.
      </p>
      <form
        className="record-form form-grid"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            const r = await api.post("/api/v1/institutions", form);
            setCreated(r.data);
            setForm({ ...form, name: "", address: "" });
          }, "Institution created");
        }}
      >
        <label>
          Name
          <input
            required
            maxLength={180}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </label>
        <label>
          Type
          <select
            value={form.kind}
            onChange={(e) => setForm({ ...form, kind: e.target.value })}
          >
            {KINDS.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          Academic year
          <input
            required
            maxLength={20}
            placeholder="2026-27"
            value={form.academic_year}
            onChange={(e) =>
              setForm({ ...form, academic_year: e.target.value })
            }
          />
        </label>
        <label>
          First campus name
          <input
            required
            maxLength={180}
            value={form.campus_name}
            onChange={(e) => setForm({ ...form, campus_name: e.target.value })}
          />
        </label>
        <label>
          Address
          <input
            maxLength={250}
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
        </label>
        <div className="form-actions">
          <button className="primary" disabled={busy}>
            Create institution
          </button>
        </div>
      </form>
      {created && (
        <p>
          {created.name} is ready for setup.{" "}
          <button
            className="secondary"
            onClick={() => onSwitch(created.tenant_id)}
          >
            Switch to {created.name}
          </button>
        </p>
      )}
    </section>
  );
}

export default function InstitutionSettings({
  institution,
  onChange,
  onBrandingChange,
  onSwitch,
}) {
  const [revision, setRevision] = useState(0);
  const bump = () => setRevision((v) => v + 1);
  return (
    <div className="settings-page">
      <div className="page-title">
        <div>
          <h1>Institution settings</h1>
          <p>Profile, campuses, hierarchy, branding and onboarding.</p>
        </div>
      </div>
      <Onboarding revision={revision} />
      <Profile
        institution={institution}
        onChange={(i) => {
          onChange(i);
          bump();
        }}
      />
      <Campuses revision={revision} onChanged={bump} />
      <Hierarchy revision={revision} onChanged={bump} />
      <Branding
        revision={revision}
        onBrandingChange={onBrandingChange}
        onChanged={bump}
      />
      {onSwitch && <NewInstitution onSwitch={onSwitch} />}
    </div>
  );
}
