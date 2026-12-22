import { FolderOpen } from "lucide-react";
import { t } from "../i18n.js";
import {
  captureDocument,
  decodeQRFile,
  scanQR,
  pickDocument,
} from "../native-tools.js";
import React, { useEffect, useState, useRef } from "react";
import { api } from "../api";
import { saveDownload, printContent } from "../downloads.js";
import { session } from "../session.js";
import DocumentPolicy from "./DocumentPolicy.jsx";
export default function IdentityDocuments({ user }) {
  return (
    <IdentityContent
      key={`${user.tenant_id}:${user.id}:${user.campus_id}:${user.role}`}
      user={user}
    />
  );
}
function IdentityContent({ user }) {
  const root = "/api/v1/identity-documents",
    [docs, D] = useState([]),
    [token, T] = useState(null),
    [group, G] = useState(""),
    [photo, P] = useState(null),
    [preview, Q] = useState(""),
    [scan, S] = useState(""),
    [result, R] = useState(""),
    [error, E] = useState(""),
    [busy, B] = useState(false);
  const [students, setStudents] = useState([]),
    [certificateResult, setCertificateResult] = useState(""),
    [selectedCertificates, setSelectedCertificates] = useState([]),
    [revoking, setRevoking] = useState(null),
    [reason, setReason] = useState("");
  const [documentFilter, setDocumentFilter] = useState({}),
    [documentOffset, setDocumentOffset] = useState(0),
    [documentMore, setDocumentMore] = useState(false);
  const [renewal, setRenewal] = useState(null);
  const identityRef = useRef(null);
  const [history, setHistory] = useState(null),
    [reminders, setReminders] = useState(null),
    [reminderDays, setReminderDays] = useState(30);
  const admin = user.role === "Institution Admin",
    verify = ["Institution Admin", "Campus Admin", "Teacher", "HR"].includes(
      user.role,
    );
  const running = useRef(false);
  async function run(fn) {
    if (running.current) return;
    running.current = true;
    B(true);
    E("");
    try {
      await fn();
    } catch (e) {
      const detail = e.response?.data?.detail;
      E(t(typeof detail === "string" ? detail : e.message || "Request failed"));
    } finally {
      running.current = false;
      B(false);
    }
  }
  async function load(filters = documentFilter, offset = documentOffset) {
    const rows = (
      await api.get(root + "/documents", {
        params: { ...filters, offset, limit: 26 },
      })
    ).data;
    D(rows.slice(0, 25));
    setDocumentMore(rows.length > 25);
    setDocumentFilter(filters);
    setDocumentOffset(offset);
    setSelectedCertificates([]);
  }
  useEffect(() => {
    run(async () => {
      await load();
      if (admin) {
        const response = await api.get("/api/v1/workflow-recipients");
        setStudents(response.data.filter((x) => x.role === "Student"));
      }
    });
  }, []);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  useEffect(() => {
    if (!token) return;
    const timer = setTimeout(() => T(null), 120000);
    return () => clearTimeout(timer);
  }, [token]);
  return (
    <section className="panel college-identitydocuments documents-layout university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!">
      <style>{`.documents-layout{display:grid;gap:16px;min-width:0}.documents-layout form.document-upload,.documents-layout form.document-search{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))!important;gap:14px!important;align-items:end!important;padding:16px;border:1px solid color-mix(in srgb,currentColor 15%,transparent);border-radius:12px}.documents-layout form:is(.document-upload,.document-search)>h3,.documents-layout form.document-upload>p{grid-column:1/-1;margin:0}.documents-layout form:is(.document-upload,.document-search)>label{display:grid!important;gap:8px;min-width:0}.documents-layout form:is(.document-upload,.document-search) label :is(input,select){width:100%!important;min-width:0;min-height:44px}.documents-layout form.document-upload input[type=file]{padding:8px;border:1px dashed currentColor;border-radius:8px}.documents-layout .document-actions{grid-column:1/-1;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:10px}.documents-layout :is(.document-actions,form.document-upload)>button,.documents-layout>button{width:auto!important;min-width:100px;padding:10px 16px!important;min-height:42px;justify-self:start}.documents-layout form.document-upload>button[type=submit]{grid-column:1/-1;justify-self:end}.documents-layout article{min-width:0;overflow-wrap:anywhere}`}</style>
      <style>{`.college-web .college-identitydocuments{display:grid;gap:14px;min-width:0}.college-web .college-identitydocuments>h1{margin:0;font-size:clamp(22px,2vw,26px)}.college-web .college-identitydocuments>p[role=status]:empty{display:none}.college-web .college-identitydocuments .record-form{min-width:0;align-items:end}.college-web .college-identitydocuments .record-form :is(h2,h3,fieldset){grid-column:1/-1}.college-web .college-identitydocuments :is(article,p,td){overflow-wrap:anywhere}.college-web .college-identitydocuments .table-scroll{min-width:0;max-width:100%}.college-web .college-identitydocuments .record-form button{min-height:44px}.college-web .college-identitydocuments iframe{max-width:100%;border:1px solid var(--c-border);border-radius:9px}.college-web .college-identitydocuments .flex.items-center{flex-wrap:wrap}`}</style>
      <h2>{t("Identity & Documents")}</h2>
      {error && <p role="alert">{error}</p>}
      {admin && (
        <form
          className="record-form document-search university:grid! university:grid-cols-1! university:md:grid-cols-2! university:gap-4! university:[&>label]:min-w-0! university:[&>label:has(textarea)]:col-span-full! university:[&>button]:w-auto! university:[&>button]:justify-self-end! university:[&>button]:col-span-full! school:grid! school:grid-cols-1! school:md:grid-cols-2! school:gap-4! school:[&>label]:min-w-0! school:[&>label:has(textarea)]:col-span-full! school:[&>button]:w-auto! school:[&>button]:justify-self-end! school:[&>button]:col-span-full! college:grid! college:grid-cols-1! college:md:grid-cols-2! college:gap-4! college:[&>label]:min-w-0! college:[&>label:has(textarea)]:col-span-full! college:[&>button]:w-auto! college:[&>button]:justify-self-end! college:[&>button]:col-span-full!"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const data = new FormData(form);
            run(async () => {
              const ids = data.getAll("student_id").map(Number);
              if (!ids.length || ids.length > 50)
                throw Error(t("Select 1 to 50 students"));
              const response = await api.post(root + "/certificates/bulk", {
                student_ids: ids,
                title: data.get("title"),
                description: data.get("description"),
                template: data.get("template"),
              });
              setCertificateResult(
                `${response.data.count} ${t("certificate(s) issued")}`,
              );
              form.reset();
              await load();
            });
          }}
        >
          <h3>{t("Issue student certificate")}</h3>
          <label>
            {t("Select students (up to 50)")}
            <select name="student_id" multiple required size={6}>
              {students.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name} ({x.id})
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("Certificate type")}
            <select name="template">
              {["Academic", "Achievement", "Participation", "Completion"].map(
                (x) => (
                  <option key={x}>{t(x)}</option>
                ),
              )}
            </select>
          </label>
          <label>
            {t("Certificate title")}
            <input name="title" required maxLength={120} />
          </label>
          <label>
            {t("Description")}
            <textarea name="description" maxLength={1000} />
          </label>
          <button disabled={busy}>{t("Generate certificates")}</button>
        </form>
      )}
      {certificateResult && <p role="status">{certificateResult}</p>}
      {verify && globalThis.Capacitor?.isNativePlatform?.() && (
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            run(async () => {
              const codes = await scanQR();
              if (!codes.length) throw Error(t("No QR found"));
              S(codes[0]);
              R(
                t(
                  "QR captured. Verify the identity or select an attendance group.",
                ),
              );
            })
          }
        >
          {t("Scan QR with camera")}
        </button>
      )}
      <button
        disabled={busy}
        onClick={() =>
          run(async () => T((await api.post(root + "/credential")).data))
        }
      >
        {t("Generate temporary identity code")}
      </button>
      {token && (
        <article
          ref={identityRef}
          className="rounded-xl border p-4 bg-white text-black"
        >
          <h3>
            GAINT Academy — {t(token.role === "Student" ? "Student" : "Member")}{" "}
            {t("identity")}
          </h3>
          <p>
            {token.name} · {token.role} · ID {token.user_id}
          </p>
          <img
            alt={t("Temporary identity QR")}
            width="180"
            height="180"
            src={
              "data:image/svg+xml;charset=utf-8," +
              encodeURIComponent(token.qr_svg)
            }
          />
          <p>{t("Expires in two minutes")}</p>
          <button
            disabled={busy}
            onClick={() =>
              run(() =>
                printContent(identityRef.current, {
                  title: "GAINT Academy identity",
                  includeImage: true,
                }),
              )
            }
          >
            {t("Print identity")}
          </button>
        </article>
      )}
      {verify && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              const match =
                /^(?:gaintacademy:certificate:)?([1-9][0-9]*)$/.exec(
                  scan.trim(),
                );
              if (match) {
                const r = (
                  await api.get(root + "/certificates/" + match[1] + "/verify")
                ).data;
                R(
                  t("Certificate {{id}}: {{validity}}", {
                    id: r.id,
                    validity: t(r.valid ? "Valid" : "Invalid"),
                  }),
                );
                return;
              }
              const r = (await api.post(root + "/verify", { token: scan }))
                .data;
              R(t("{{name}} — {{role}}", { name: r.name, role: t(r.role) }));
            });
          }}
        >
          <label>
            {t("Identity code")}
            <input value={scan} onChange={(e) => S(e.target.value)} required />
          </label>
          <button disabled={busy}>{t("Verify identity or certificate")}</button>
          <p>{result}</p>
        </form>
      )}
      {verify && (
        <>
          <label>
            {t("Scan QR image")}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f)
                  run(async () => {
                    const codes = await decodeQRFile(f);
                    if (!codes.length) throw Error(t("No QR found"));
                    S(codes[0]);
                  });
              }}
            />
          </label>
          {["Institution Admin", "Teacher"].includes(user.role) && (
            <>
              <label>
                {t("Attendance group ID")}
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={group}
                  onChange={(e) => G(e.target.value)}
                />
              </label>
              <button
                disabled={
                  busy ||
                  !Number.isSafeInteger(Number(group)) ||
                  Number(group) <= 0 ||
                  !scan.trim()
                }
                onClick={() =>
                  run(async () => {
                    const r = await api.post(root + "/attendance", {
                      group_id: Number(group),
                      token: scan,
                    });
                    R(
                      t("Attendance: {{status}}", { status: t(r.data.status) }),
                    );
                  })
                }
              >
                {t("Mark QR attendance")}
              </button>
            </>
          )}
        </>
      )}
      {user.role !== "Auditor" && (
        <form
          className="document-upload"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const f = new FormData(form);
            if (photo) f.set("upload", photo, photo.name || "capture.jpg");
            if (!f.get("upload")?.size) {
              E(t("Select a document first"));
              return;
            }
            if (renewal) {
              f.set("previous_id", String(renewal.id));
              f.set("category", renewal.category);
              if (!f.get("expires_on")) {
                E(t("Renewal expiry is required"));
                return;
              }
            }
            if (!f.get("expires_on")) f.delete("expires_on");
            run(async () => {
              await api.post(root + "/documents", f, {
                headers: { "Content-Type": "multipart/form-data" },
              });
              P(null);
              setRenewal(null);
              form.reset();
              await load();
            });
          }}
        >
          {renewal && (
            <p>
              {t("Renewing document {{id}} — {{category}}", {
                id: renewal.id,
                category: t(renewal.category),
              })}
              <button type="button" onClick={() => setRenewal(null)}>
                {t("Cancel renewal")}
              </button>
            </p>
          )}
          <label>
            {t("Document")}
            {globalThis.Capacitor?.getPlatform?.() === "android" ? (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const file = await pickDocument();
                    if (file) P(file);
                  })
                }
              >
                {t("Select document")}
              </button>
            ) : (
              <input
                type="file"
                name="upload"
                accept="application/pdf,image/jpeg,image/png"
                required={!photo}
              />
            )}
          </label>
          <label>
            {t("Category")}
            <select name="category">
              {["Identity", "Academic", "Employment", "Other"].map((x) => (
                <option key={x}>{t(x)}</option>
              ))}
            </select>
          </label>
          <label>
            {t("Expiry")}
            <input type="date" name="expires_on" required={!!renewal} />
          </label>
          {globalThis.Capacitor?.isNativePlatform?.() && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const path = await captureDocument();
                  const response = await fetch(path);
                  if (!response.ok) throw Error(t("Capture unavailable"));
                  P(await response.blob());
                })
              }
            >
              {t("Capture document")}
            </button>
          )}
          {photo && (
            <p>
              {photo.name || t("Camera capture ready")}
              <button type="button" onClick={() => P(null)}>
                {t("Clear")}
              </button>
            </p>
          )}
          <button type="submit" disabled={busy}>
            {t("Upload document")}
          </button>
        </form>
      )}
      {preview && (
        <div>
          <button onClick={() => Q("")}>{t("Close preview")}</button>
          <iframe
            title={t("Document preview")}
            sandbox=""
            src={preview}
            className="w-full h-96"
          />
        </div>
      )}
      {
        <button
          disabled={busy || !selectedCertificates.length}
          onClick={() =>
            run(async () => {
              const r = await api.post(
                root + "/certificates/download",
                { ids: selectedCertificates },
                { responseType: "blob" },
              );
              await saveDownload(r.data, "certificates.zip", {
                expectedToken: r.config?.headers?.Authorization?.replace(
                  /^Bearer /,
                  "",
                ),
              });
            })
          }
        >
          {t("Download selected certificates ({{number}})", {
            number: selectedCertificates.length,
          })}
        </button>
      }
      <form
        className="record-form university:grid! university:grid-cols-1! university:md:grid-cols-2! university:gap-4! university:[&>label]:min-w-0! university:[&>label:has(textarea)]:col-span-full! university:[&>button]:w-auto! university:[&>button]:justify-self-end! university:[&>button]:col-span-full! school:grid! school:grid-cols-1! school:md:grid-cols-2! school:gap-4! school:[&>label]:min-w-0! school:[&>label:has(textarea)]:col-span-full! school:[&>button]:w-auto! school:[&>button]:justify-self-end! school:[&>button]:col-span-full! college:grid! college:grid-cols-1! college:md:grid-cols-2! college:gap-4! college:[&>label]:min-w-0! college:[&>label:has(textarea)]:col-span-full! college:[&>button]:w-auto! college:[&>button]:justify-self-end! college:[&>button]:col-span-full!"
        onSubmit={(e) => {
          e.preventDefault();
          const filters = Object.fromEntries(
            [...new FormData(e.currentTarget)].filter(([, v]) => v !== ""),
          );
          run(() => load(filters, 0));
        }}
      >
        <h3>{t("Search documents")}</h3>
        <label>
          {t("Reference")}
          <input name="reference" type="number" min="1" step="1" />
        </label>
        {admin && (
          <label>
            {t("Owner ID")}
            <input name="owner_id" type="number" min="1" step="1" />
          </label>
        )}
        <label>
          {t("Category")}
          <select name="category">
            <option value="">{t("All categories")}</option>
            {["Identity", "Academic", "Employment", "Certificate", "Other"].map(
              (x) => (
                <option key={x}>{t(x)}</option>
              ),
            )}
          </select>
        </label>
        <label>
          {t("Status")}
          <select name="status">
            <option value="">{t("All statuses")}</option>
            {["Pending", "Approved", "Rejected", "Revoked", "Archived"].map(
              (x) => (
                <option key={x}>{t(x)}</option>
              ),
            )}
          </select>
        </label>
        <div className="document-actions university:flex! university:flex-wrap! university:gap-2! university:justify-end! school:flex! school:flex-wrap! school:gap-2! school:justify-end! college:flex! college:flex-wrap! college:gap-2! college:justify-end!">
          <button type="submit" disabled={busy}>
            {t("Search")}
          </button>
          <button
            type="reset"
            disabled={busy}
            onClick={() => run(() => load({}, 0))}
          >
            {t("Reset")}
          </button>
        </div>
      </form>
      {!docs.length && !busy && (
        <div className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-current/20 p-5 text-center">
          <FolderOpen size={30} aria-hidden="true" />
          {t("No documents found")}
        </div>
      )}
      <button
        disabled={busy}
        onClick={() =>
          run(async () =>
            setReminders(
              (
                await api.get(root + "/expiry-reminders", {
                  params: { days: reminderDays },
                })
              ).data,
            ),
          )
        }
      >
        {t("View expiry reminders")}
      </button>
      {admin && (
        <DocumentPolicy
          onLoaded={(policy) => {
            setReminderDays(policy.reminder_days);
            setReminders(null);
          }}
        />
      )}
      {reminders && (
        <section>
          <h3>
            {t("Expired or expiring within {{days}} days", {
              days: reminderDays,
            })}
          </h3>
          <button onClick={() => setReminders(null)}>{t("Close")}</button>
          {!reminders.length && <p>{t("No expiry reminders")}</p>}
          {reminders.map((d) => (
            <p key={d.id}>
              Document {d.id} — {d.category} — {d.expires_on} — {d.lifecycle}
            </p>
          ))}
          {reminders.length === 100 && (
            <p>{t("Showing first 100 reminders")}</p>
          )}
        </section>
      )}
      {history && (
        <section>
          <h3>{t("Document version history")}</h3>
          <button onClick={() => setHistory(null)}>{t("Close history")}</button>
          {history.map((d) => (
            <article key={d.id}>
              <p>
                Document {d.id} — {d.status} — {d.created_at}{" "}
                {d.previous_id ? "— Replaces " + d.previous_id : ""}
              </p>
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const r = await api.get(
                      root + "/documents/" + d.id + "/download",
                      { responseType: "blob" },
                    );
                    await saveDownload(r.data, "document-" + d.id + ".pdf", {
                      expectedToken: r.config?.headers?.Authorization?.replace(
                        /^Bearer /,
                        "",
                      ),
                    });
                  })
                }
              >
                {t("Download version")}
              </button>
            </article>
          ))}
        </section>
      )}
      {docs.map((d) => (
        <article key={d.id}>
          <button
            disabled={busy}
            onClick={() =>
              run(async () =>
                setHistory(
                  (await api.get(root + "/documents/" + d.id + "/history"))
                    .data,
                ),
              )
            }
          >
            {t("Version history")}
          </button>
          {d.category === "Certificate" && d.status === "Approved" && (
            <label>
              <input
                type="checkbox"
                checked={selectedCertificates.includes(d.id)}
                disabled={
                  busy ||
                  (!selectedCertificates.includes(d.id) &&
                    selectedCertificates.length >= 50)
                }
                onChange={(e) =>
                  setSelectedCertificates((old) =>
                    e.target.checked
                      ? [...old, d.id]
                      : old.filter((id) => id !== d.id),
                  )
                }
              />
              {t("Select certificate {{id}}", { id: d.id })}
            </label>
          )}
          <p>
            {t("Document {{id}} — {{category}} — {{status}} {{lifecycle}}", {
              id: d.id,
              category: t(d.category),
              status: t(d.status),
              lifecycle: t(d.lifecycle || (d.expired ? "Expired" : "Current")),
            })}
          </p>
          {d.previous_id && (
            <p>{t("Replaces document {{id}}", { id: d.previous_id })}</p>
          )}
          {d.owner_id === user.id &&
            d.status === "Approved" &&
            d.category !== "Certificate" && (
              <button disabled={busy} onClick={() => setRenewal(d)}>
                {t("Renew document")}
              </button>
            )}
          <button
            disabled={busy}
            onClick={() =>
              run(async () => {
                const r = await api.get(
                  root + "/documents/" + d.id + "/download",
                  { responseType: "blob" },
                );
                const expectedToken = r.config?.headers?.Authorization?.replace(
                  /^Bearer /,
                  "",
                );
                if (!expectedToken || session.getToken() !== expectedToken)
                  throw Error(
                    t("Session changed; request this document again"),
                  );
                if (globalThis.Capacitor?.isNativePlatform?.())
                  await saveDownload(r.data, "document-" + d.id + ".pdf", {
                    expectedToken,
                  });
                else Q(URL.createObjectURL(r.data));
              })
            }
          >
            {t("Preview")}
          </button>
          <button
            disabled={busy}
            onClick={() =>
              run(async () => {
                const r = await api.get(
                  root + "/documents/" + d.id + "/download",
                  { responseType: "blob" },
                );
                await saveDownload(r.data, "document-" + d.id + ".pdf", {
                  expectedToken: r.config?.headers?.Authorization?.replace(
                    /^Bearer /,
                    "",
                  ),
                });
              })
            }
          >
            {t("Download")}
          </button>
          {admin &&
            d.owner_id !== user.id &&
            d.status === "Pending" &&
            ["Approved", "Rejected"].map((status) => (
              <button
                key={status}
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await api.put(root + "/documents/" + d.id + "/review", {
                      status,
                    });
                    await load();
                  })
                }
              >
                {status}
              </button>
            ))}
          {d.category === "Certificate" && (
            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const response = await api.get(
                    root + "/certificates/" + d.id + "/verify",
                  );
                  setCertificateResult(
                    t("Certificate {{id}}: {{validity}}", {
                      id: d.id,
                      validity: t(response.data.valid ? "Valid" : "Invalid"),
                    }),
                  );
                })
              }
            >
              {t("Verify certificate")}
            </button>
          )}
          {admin && d.category === "Certificate" && d.status === "Approved" && (
            <>
              <button
                disabled={busy}
                onClick={() => {
                  setRevoking(d.id);
                  setReason("");
                }}
              >
                {t("Revoke certificate")}
              </button>
              {revoking === d.id && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    run(async () => {
                      await api.put(
                        root + "/certificates/" + d.id + "/revoke",
                        { reason: reason.trim() },
                      );
                      setRevoking(null);
                      setCertificateResult(t("Certificate revoked"));
                      await load();
                    });
                  }}
                >
                  <label>
                    {t("Revocation reason")}
                    <textarea
                      required
                      minLength={3}
                      maxLength={500}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </label>
                  <button disabled={busy || reason.trim().length < 3}>
                    {t("Confirm revocation")}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setRevoking(null)}
                  >
                    {t("Cancel")}
                  </button>
                </form>
              )}
            </>
          )}
          {d.owner_id === user.id &&
            !["Approved", "Revoked", "Archived"].includes(d.status) &&
            user.role !== "Auditor" && (
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await api.delete(root + "/documents/" + d.id);
                    await load();
                  })
                }
              >
                {t("Delete")}
              </button>
            )}
        </article>
      ))}
      {(documentOffset > 0 || documentMore) && (
        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            disabled={busy || documentOffset === 0}
            onClick={() =>
              run(() => load(documentFilter, Math.max(0, documentOffset - 25)))
            }
          >
            {t("Previous")}
          </button>
          <span>
            {t("Page {{number}}", {
              number: Math.floor(documentOffset / 25) + 1,
            })}
          </span>
          <button
            disabled={busy || !documentMore}
            onClick={() => run(() => load(documentFilter, documentOffset + 25))}
          >
            {t("Next")}
          </button>
        </div>
      )}
    </section>
  );
}
