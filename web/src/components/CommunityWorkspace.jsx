import { RefreshCw, Link2, Inbox, LayoutGrid, Video, Images, ClipboardList, CalendarDays, MessageCircle, BookOpen, Newspaper, FileText, Mail, Gift, Plus } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { t } from "../i18n.js";
import { session } from "../session.js";
import { saveDownload } from "../downloads.js";
import { openResource, resourceURL } from "../community-links.js";

export const COMMUNITY_MODULES = {
  "K-Links": "LINK",
  Webinars: "WEBINAR",
  "Campus Tube": "VIDEO",
  "Photo Gallery": "GALLERY",
  "Feedback Surveys": "SURVEY",
  "Extra Curricular": "ACTIVITY",
  "Discussion Forum": "FORUM",
  "Question Banks": "QUESTION_BANK",
  "Campus News": "NEWS",
  "E-Circulars": "CIRCULAR",
  "Mailing Groups": "MAILING_GROUP",
  "Birthday Greetings": "BIRTHDAY",
};
const communityIcons = { LINK: Link2, WEBINAR: Video, VIDEO: Video, GALLERY: Images, SURVEY: ClipboardList, ACTIVITY: CalendarDays, FORUM: MessageCircle, QUESTION_BANK: BookOpen, NEWS: Newspaper, CIRCULAR: FileText, MAILING_GROUP: Mail, BIRTHDAY: Gift };
const apiRoot = "/api/v1/community";
const newForm = (kind) => ({
  title: "",
  details: "",
  group_id: "",
  starts_at: "",
  ends_at: "",
  capacity: "",
  url: "",
  subject: "",
  academic_year: "",
  members: [],
  questions: [
    {
      prompt: "",
      choices: kind === "QUESTION_BANK" ? ["", "", "", ""] : [],
      answer: "",
    },
  ],
});
const localTime = (value) =>
  value
    ? new Date(
        new Date(value).getTime() - new Date(value).getTimezoneOffset() * 60000,
      )
        .toISOString()
        .slice(0, 16)
    : "";
export default function CommunityWorkspace({ user, title }) {
  return (
    <CommunityContent
      key={`${user.tenant_id}:${user.id}:${user.campus_id}:${user.role}:${title}`}
      user={user}
      title={title}
    />
  );
}
function CommunityContent({ user, title }) {
  const kind = COMMUNITY_MODULES[title],
    publisher = ["Institution Admin", "Campus Admin", "Teacher"].includes(
      user.role,
    ),
    learner = ["Student", "Parent / Guardian"].includes(user.role);
  const [rows, setRows] = useState([]),
    [groups, setGroups] = useState([]),
    [people, setPeople] = useState([]),
    [form, setForm] = useState(() => newForm(kind)),
    [editing, setEditing] = useState(null),
    [permissions, setPermissions] = useState([]);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [offset, setOffset] = useState(0),
    [media, setMedia] = useState(null),
    [responses, setResponses] = useState(null),
    [responseOffset, setResponseOffset] = useState(0),
    [joined, setJoined] = useState(null),
    [selectedBirthdays, setSelectedBirthdays] = useState([]),
    [greeting, setGreeting] = useState("Wishing you a happy birthday!");
  const mediaURL = useRef(null),
    mounted = useRef(true);
  const canCreate =
    ((publisher && permissions.includes("create")) ||
      (kind === "FORUM" && learner && permissions.includes("submit"))) &&
    kind !== "BIRTHDAY";
  const canSubmit = permissions.includes("submit");
  async function load(page = offset) {
    const response = await api.get(
      kind === "BIRTHDAY" ? apiRoot + "/birthdays" : apiRoot + "/items",
      { params: kind === "BIRTHDAY" ? {} : { kind, offset: page, limit: 25 } },
    );
    if (mounted.current) setRows(response.data);
  }
  useEffect(() => {
    mounted.current = true;
    api
      .get("/api/v1/module-access/" + encodeURIComponent(title))
      .then((r) => {
        if (mounted.current) setPermissions(r.data.permissions || []);
      })
      .catch(() => setError(t("Unable to load module permissions")));
    if (publisher || (kind === "FORUM" && learner))
      api
        .get("/api/v1/academic/groups")
        .then((r) => {
          if (mounted.current) setGroups(r.data);
        })
        .catch(() => {});
    if (kind === "MAILING_GROUP")
      api
        .get("/api/v1/communication/recipients")
        .then((r) => {
          if (mounted.current) setPeople(r.data);
        })
        .catch(() => setError(t("Unable to load eligible recipients")));
    return () => {
      mounted.current = false;
      if (mediaURL.current) URL.revokeObjectURL(mediaURL.current);
    };
  }, []);
  useEffect(() => {
    load(offset).catch(() => setError(t("Unable to load catalogue records")));
  }, [offset]);
  async function run(action) {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
      await load();
      if (mounted.current) setMessage(t("Saved successfully"));
    } catch (e) {
      if (mounted.current)
        setError(
          typeof e.response?.data?.detail === "string"
            ? t(e.response.data.detail)
            : t(e.message || "Request failed"),
        );
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  const change = (key, value) => setForm((old) => ({ ...old, [key]: value }));
  const questionChange = (index, key, value) =>
    setForm((old) => ({
      ...old,
      questions: old.questions.map((q, i) =>
        i === index ? { ...q, [key]: value } : q,
      ),
    }));
  function reset() {
    setForm(newForm(kind));
    setEditing(null);
  }
  async function save(event) {
    event.preventDefault();
    await run(async () => {
      const data = {};
      if (["LINK", "WEBINAR", "VIDEO"].includes(kind) && form.url)
        data.url = resourceURL(form.url);
      if (kind === "MAILING_GROUP") data.member_ids = form.members;
      if (["SURVEY", "QUESTION_BANK"].includes(kind)) {
        data.questions = form.questions;
        if (kind === "QUESTION_BANK") {
          data.subject = form.subject;
          data.academic_year = form.academic_year;
        }
      }
      const payload = {
        kind,
        title: form.title,
        details: form.details,
        group_id: form.group_id ? Number(form.group_id) : null,
        starts_at: form.starts_at
          ? new Date(form.starts_at).toISOString()
          : null,
        ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : null,
        capacity: form.capacity ? Number(form.capacity) : null,
        data,
      };
      if (editing)
        await api.put(apiRoot + "/items/" + editing.id, {
          ...payload,
          version: editing.version,
        });
      else await api.post(apiRoot + "/items", payload);
      reset();
    });
  }
  function edit(row) {
    const data = row.data;
    setEditing(row);
    setForm({
      title: row.title,
      details: row.details,
      group_id: row.group_id ? String(row.group_id) : "",
      starts_at: localTime(row.starts_at),
      ends_at: localTime(row.ends_at),
      capacity: row.capacity ?? "",
      url: data.url || "",
      subject: data.subject || "",
      academic_year: data.academic_year || "",
      members: data.member_ids || [],
      questions: data.questions || newForm(kind).questions,
    });
  }
  async function preview(row, asset) {
    await run(async () => {
      const expected = session.getToken();
      const response = await api.get(
        `${apiRoot}/items/${row.id}/assets/${asset.id}`,
        { responseType: "blob" },
      );
      if (!expected || session.getToken() !== expected)
        throw new Error(t("Session changed; open this attachment again"));
      if (
        globalThis.Capacitor?.isNativePlatform?.() &&
        asset.mime === "application/pdf"
      ) {
        await saveDownload(response.data, `asset-${asset.id}.pdf`, {
          expectedToken: expected,
        });
        return;
      }
      if (mediaURL.current) URL.revokeObjectURL(mediaURL.current);
      mediaURL.current = URL.createObjectURL(response.data);
      setMedia({
        url: mediaURL.current,
        mime: asset.mime,
        name: asset.filename,
      });
    });
  }
  async function download(row, asset) {
    await run(async () => {
      const response = await api.get(
        `${apiRoot}/items/${row.id}/assets/${asset.id}`,
        { responseType: "blob" },
      );
      const extension = {
        "image/png": "png",
        "image/jpeg": "jpg",
        "video/mp4": "mp4",
        "application/pdf": "pdf",
      }[asset.mime];
      await saveDownload(response.data, `asset-${asset.id}.${extension}`, {
        expectedToken: response.config?.headers?.Authorization?.replace(
          /^Bearer /,
          "",
        ),
      });
    });
  }
  async function responsePage(row, page = 0) {
    const { data } = await api.get(`${apiRoot}/items/${row.id}/responses`, {
      params: { offset: page, limit: 25 },
    });
    setResponses({ row, rows: data });
    setResponseOffset(page);
  }
  const field = (key, label, type = "text", required = true) => (
    <label>
      {label}
      <input
        required={required}
        type={type}
        value={form[key]}
        maxLength={type === "text" ? 180 : undefined}
        min={type === "number" ? 1 : undefined}
        max={type === "number" ? 100000 : undefined}
        onChange={(e) => change(key, e.target.value)}
      />
    </label>
  );
  return (
    <section className="panel college-communityworkspace school-community-layout university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto!"><style>{`.college-web .college-communityworkspace{display:grid;gap:14px;min-width:0}.college-web .college-communityworkspace>h1{margin:0;font-size:clamp(22px,2vw,26px)}.college-web .college-communityworkspace>p[role=status]:empty{display:none}.college-web .college-communityworkspace .record-form{min-width:0;align-items:end}.college-web .college-communityworkspace .record-form :is(h2,h3,fieldset){grid-column:1/-1}.college-web .college-communityworkspace :is(article,p,td){overflow-wrap:anywhere}.college-web .college-communityworkspace .table-scroll{min-width:0;max-width:100%}.college-web .college-communityworkspace .record-form button{min-height:44px}.college-web .college-communityworkspace article.panel{padding:14px;margin:0}.college-web .college-communityworkspace .whitespace-pre-wrap{line-height:1.55} .college-communityworkspace .community-editor{grid-template-columns:repeat(2,minmax(0,1fr))!important;align-items:start!important}.college-communityworkspace .community-editor>label:first-of-type{grid-column:1/-1}.college-communityworkspace .community-editor>button{grid-column:1/-1;justify-self:end!important;width:auto!important}.college-communityworkspace header>button{width:auto!important;min-width:0!important}@media(max-width:640px){.college-communityworkspace .community-editor{grid-template-columns:minmax(0,1fr)!important}}`}</style>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-current/10 pb-3"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-lg bg-blue-500/10 text-blue-600">{React.createElement(communityIcons[kind] || LayoutGrid, { size: 20, "aria-hidden": true })}</span><h1 className="m-0! p-0! text-xl font-semibold">{t(title)}</h1></div><button type="button" className="w-auto! min-w-0! inline-flex items-center gap-2" disabled={busy} onClick={() => run(() => load())}><RefreshCw size={16} aria-hidden="true"/>{t("Refresh")}</button></header>
      {error && <p role="alert">{error}</p>}
      <p role="status">{message}</p>

      {canCreate && (
        <form className="record-form community-editor min-w-0 university:grid! university:grid-cols-1! university:md:grid-cols-2! university:gap-4! university:[&>label]:min-w-0! university:[&>label:has(textarea)]:col-span-full! university:[&>button]:w-auto! university:[&>button]:justify-self-end! university:[&>button]:col-span-full! school:grid! school:grid-cols-1! school:md:grid-cols-2! school:gap-4! school:[&>label]:min-w-0! school:[&>label:has(textarea)]:col-span-full! school:[&>button]:w-auto! school:[&>button]:justify-self-end! school:[&>button]:col-span-full! college:grid! college:grid-cols-1! college:md:grid-cols-2! college:gap-4! college:[&>label]:min-w-0! college:[&>label:has(textarea)]:col-span-full! college:[&>button]:w-auto! college:[&>button]:justify-self-end! college:[&>button]:col-span-full!" onSubmit={save}>
          <h2 className="community-form-heading">{editing ? t("Edit draft") : t("Create draft")}</h2>
          {field("title", "Title")}
          <label>
            {t("Details")}
            <textarea
              maxLength={5000}
              value={form.details}
              onChange={(e) => change("details", e.target.value)}
            />
          </label>
          {kind !== "MAILING_GROUP" && (
            <label>
              {t("Academic group")}
              <select
                required={["Teacher", "Student", "Parent / Guardian"].includes(
                  user.role,
                )}
                value={form.group_id}
                onChange={(e) => change("group_id", e.target.value)}
              >
                <option value="">{t("Current campus")}</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {["LINK", "WEBINAR", "VIDEO"].includes(kind) &&
            field(
              "url",
              kind === "VIDEO"
                ? "Optional video viewing URL"
                : "HTTPS resource URL",
              "url",
              kind !== "VIDEO",
            )}
          {["WEBINAR", "ACTIVITY"].includes(kind) && (
            <>
              {field("starts_at", "Starts", "datetime-local")}
              {field("ends_at", "Ends", "datetime-local")}
              {field("capacity", "Capacity (optional)", "number", false)}
            </>
          )}
          {kind === "MAILING_GROUP" && (
            <label>
              {t("Eligible recipients")}
              <select
                required
                multiple
                value={form.members.map(String)}
                onChange={(e) =>
                  change(
                    "members",
                    Array.from(e.target.selectedOptions, (x) =>
                      Number(x.value),
                    ),
                  )
                }
              >
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.role}
                  </option>
                ))}
              </select>
            </label>
          )}
          {kind === "QUESTION_BANK" && (
            <>
              {field("subject", "Subject")}
              {field("academic_year", "Academic year")}
            </>
          )}
          {["SURVEY", "QUESTION_BANK"].includes(kind) && (
            <fieldset className="col-span-full grid min-w-0 gap-4 rounded-xl border border-current/15 p-4">
              <legend className="px-2 font-semibold">{t("Questions")}</legend>
              {form.questions.map((q, i) => (
                <div key={i} className="grid min-w-0 gap-3 rounded-xl border border-current/10 p-4">
                  <label>
                    Question {i + 1}
                    <input
                      required
                      maxLength={1000}
                      value={q.prompt}
                      onChange={(e) =>
                        questionChange(i, "prompt", e.target.value)
                      }
                    />
                  </label>
                  {kind === "SURVEY" && (
                    <label>
                      {t("Answer format")}
                      <select
                        value={q.choices.length ? "choice" : "text"}
                        onChange={(e) =>
                          questionChange(
                            i,
                            "choices",
                            e.target.value === "choice" ? ["", ""] : [],
                          )
                        }
                      >
                        <option value="text">{t("Written response")}</option>
                        <option value="choice">{t("Multiple choice")}</option>
                      </select>
                    </label>
                  )}
                  {q.choices.map((choice, j) => (
                    <label key={j}>
                      Question {i + 1} choice {j + 1}
                      <input
                        required
                        maxLength={300}
                        value={choice}
                        onChange={(e) =>
                          questionChange(
                            i,
                            "choices",
                            q.choices.map((x, k) =>
                              k === j ? e.target.value : x,
                            ),
                          )
                        }
                      />
                    </label>
                  ))}
                  {kind === "QUESTION_BANK" && (
                    <label>
                      {t("Correct answer")}
                      <select
                        required
                        value={q.answer}
                        onChange={(e) =>
                          questionChange(i, "answer", e.target.value)
                        }
                      >
                        <option value="">{t("Select correct answer")}</option>
                        {q.choices.filter(Boolean).map((x, j) => (
                          <option key={j} value={x}>
                            {x}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {form.questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        change(
                          "questions",
                          form.questions.filter((_, j) => j !== i),
                        )
                      }
                    >
                      Remove question {i + 1}
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                disabled={form.questions.length >= 50}
                onClick={() =>
                  change("questions", [
                    ...form.questions,
                    {
                      prompt: "",
                      choices: kind === "QUESTION_BANK" ? ["", "", "", ""] : [],
                      answer: "",
                    },
                  ])
                }
              >
                <span className="inline-flex items-center gap-2"><Plus size={16} aria-hidden="true"/>{t("Add question")}</span>
              </button>
            </fieldset>
          )}
          <div className="community-form-actions university:flex! university:flex-wrap! university:justify-end! university:gap-3! university:col-span-full! school:flex! school:flex-wrap! school:justify-end! school:gap-3! school:col-span-full! college:flex! college:flex-wrap! college:justify-end! college:gap-3! college:col-span-full!"><button type="submit" disabled={busy}>
            {editing ? t("Save draft") : t("Create draft")}
          </button>
          {editing && (
            <button type="button" onClick={reset}>
              {t("Cancel editing")}
            </button>
          )}</div>
        </form>
      )}
      {kind === "BIRTHDAY" && (
        <section>
          <h2>{t("Today’s student birthdays")}</h2>
          <p>
            {t("Only recipients within your existing messaging scope are listed. External delivery follows their notification preferences.")}
          </p>
          {rows.map((r) => (
            <label key={r.user_id}>
              <input
                type="checkbox"
                disabled={r.sent || busy}
                checked={selectedBirthdays.includes(r.user_id)}
                onChange={(e) =>
                  setSelectedBirthdays((old) =>
                    e.target.checked
                      ? [...old, r.user_id]
                      : old.filter((x) => x !== r.user_id),
                  )
                }
              />
              {r.name}
              {r.sent ? " — greeting already queued" : ""}
            </label>
          ))}
          <label>
            {t("Greeting message")}
            <textarea
              required
              maxLength={2000}
              value={greeting}
              onChange={(e) => setGreeting(e.target.value)}
            />
          </label>
          <button
            disabled={
              busy ||
              !permissions.includes("message") ||
              !selectedBirthdays.length ||
              !greeting.trim()
            }
            onClick={() =>
              run(async () => {
                await api.post(apiRoot + "/birthdays/send", {
                  recipient_ids: selectedBirthdays,
                  body: greeting,
                  channels: [],
                });
                setSelectedBirthdays([]);
              })
            }
          >
            {t("Send birthday greetings")}
          </button>
        </section>
      )}
      {kind !== "BIRTHDAY" &&
        rows.map((row) => (
          <article key={row.id} className="panel community-record-card university:rounded-xl! university:border! university:border-current/10! university:p-4! university:min-w-0! university:h-auto! university:flex! university:flex-wrap! university:gap-3! university:[&>:not(button)]:basis-full! university:[&>button]:w-auto! school:rounded-xl! school:border! school:border-current/10! school:p-4! school:min-w-0! school:h-auto! school:flex! school:flex-wrap! school:gap-3! school:[&>:not(button)]:basis-full! school:[&>button]:w-auto! college:rounded-xl! college:border! college:border-current/10! college:p-4! college:min-w-0! college:h-auto! college:flex! college:flex-wrap! college:gap-3! college:[&>:not(button)]:basis-full! college:[&>button]:w-auto!">
            <div className="community-record-heading university:flex! university:justify-between! university:items-center! university:gap-2! school:flex! school:justify-between! school:items-center! school:gap-2! college:flex! college:justify-between! college:items-center! college:gap-2!"><h2>{row.title}</h2><span className="community-record-status" data-status={row.status}>{t(row.status)}</span></div>
            <p className="whitespace-pre-wrap">{row.details}</p>
            <p>
              {row.starts_at
                ? " · " + new Date(row.starts_at).toLocaleString()
                : ""}
              {row.ends_at
                ? " — " + new Date(row.ends_at).toLocaleString()
                : ""}
            </p>
            {row.can_manage && row.status === "Draft" && (
              <>
                <button disabled={busy} onClick={() => edit(row)}>
                  {t("Edit draft")}
                </button>
                <button
                  disabled={busy}
                  onClick={() =>
                    run(() =>
                      api.post(`${apiRoot}/items/${row.id}/state`, {
                        status: "Published",
                        version: row.version,
                      }),
                    )
                  }
                >
                  {t("Publish")}
                </button>
              </>
            )}
            {row.can_manage && row.status === "Published" && (
              <button
                disabled={busy}
                onClick={() =>
                  run(() =>
                    api.post(`${apiRoot}/items/${row.id}/state`, {
                      status: "Archived",
                      version: row.version,
                    }),
                  )
                }
              >
                {t("Archive")}
              </button>
            )}
            {["LINK", "VIDEO"].includes(kind) && row.data.url && (
              <>
                <p>External host: {new URL(row.data.url).hostname}</p>
                <button
                  disabled={busy}
                  onClick={() => run(() => openResource(row.data.url))}
                >
                  {t("Open resource")}
                </button>
              </>
            )}
            {["WEBINAR", "ACTIVITY"].includes(kind) && (
              <>
                <p>
                  Registered: {row.enrolled}
                  {row.capacity !== null ? " / " + row.capacity : ""}
                </p>
                {row.status === "Published" && canSubmit && (
                  <>
                    <button
                      disabled={busy || row.mine?.status === "Active"}
                      onClick={() =>
                        run(() =>
                          api.post(
                            `${apiRoot}/items/${row.id}/participate`,
                            {},
                          ),
                        )
                      }
                    >
                      {t("Register")}
                    </button>
                    {row.mine?.status === "Active" && (
                      <>
                        <button
                          disabled={busy}
                          onClick={() =>
                            run(() =>
                              api.post(
                                `${apiRoot}/items/${row.id}/participate`,
                                { withdraw: true },
                              ),
                            )
                          }
                        >
                          {t("Withdraw registration")}
                        </button>
                        {kind === "WEBINAR" && (
                          <button
                            disabled={busy}
                            onClick={() =>
                              run(async () => {
                                const { data } = await api.post(
                                  `${apiRoot}/items/${row.id}/join`,
                                );
                                setJoined({ id: row.id, url: data.url });
                              })
                            }
                          >
                            {t("Prepare to join webinar")}
                          </button>
                        )}
                      </>
                    )}
                  </>
                )}
                {joined?.id === row.id && (
                  <button onClick={() => run(() => openResource(joined.url))}>
                    {t("Open meeting")}
                  </button>
                )}
              </>
            )}
            {row.can_manage &&
              row.status === "Draft" &&
              ["VIDEO", "GALLERY", "NEWS", "CIRCULAR"].includes(kind) && (
                <label>
                  Upload{" "}
                  {kind === "VIDEO"
                    ? "MP4 video"
                    : kind === "GALLERY"
                      ? "photos"
                      : "PDF or image"}
                  <input
                    type="file"
                    multiple={kind === "GALLERY"}
                    accept={
                      kind === "VIDEO"
                        ? "video/mp4"
                        : kind === "GALLERY"
                          ? "image/png,image/jpeg"
                          : "application/pdf,image/png,image/jpeg"
                    }
                    disabled={busy}
                    onChange={(e) => {
                      const files = Array.from(e.target.files || []);
                      e.target.value = "";
                      if (files.length)
                        run(async () => {
                          for (const file of files) {
                            const upload = new FormData();
                            upload.append("upload", file);
                            await api.post(
                              `${apiRoot}/items/${row.id}/assets`,
                              upload,
                              {
                                headers: {
                                  "Content-Type": "multipart/form-data",
                                },
                              },
                            );
                          }
                        });
                    }}
                  />
                </label>
              )}
            {row.assets.map((asset) => (
              <div key={asset.id} className="community-attachment university:flex! university:flex-wrap! university:items-center! university:gap-2! university:rounded-lg! university:border! university:p-3! school:flex! school:flex-wrap! school:items-center! school:gap-2! school:rounded-lg! school:border! school:p-3! college:flex! college:flex-wrap! college:items-center! college:gap-2! college:rounded-lg! college:border! college:p-3!"><span className="community-attachment-name">
                {asset.filename} · {Math.ceil(asset.size / 1024)} KB</span>
                <button disabled={busy} onClick={() => preview(row, asset)}>
                  {t("View attachment")}
                </button>
                <button disabled={busy} onClick={() => download(row, asset)}>
                  {t("Download attachment")}
                </button>
                {row.can_manage && row.status === "Draft" && (
                  <button disabled={busy} onClick={() => run(() => api.delete(`${apiRoot}/items/${row.id}/assets/${asset.id}`, { params: { version: row.version } }))}>
                    {t("Remove draft attachment")}
                  </button>
                )}
              </div>
            ))}
            {row.status === "Published" &&
              canSubmit &&
              ["SURVEY", "QUESTION_BANK"].includes(kind) && (
                <Questionnaire
                  row={row}
                  busy={busy}
                  submit={(answers) =>
                    run(() =>
                      api.post(`${apiRoot}/items/${row.id}/participate`, {
                        answers,
                      }),
                    )
                  }
                />
              )}
            {row.status === "Published" &&
              canSubmit &&
              ["NEWS", "CIRCULAR", "VIDEO"].includes(kind) && (
                <button
                  disabled={busy || row.mine?.status === "Active"}
                  onClick={() =>
                    run(() =>
                      api.post(`${apiRoot}/items/${row.id}/participate`, {}),
                    )
                  }
                >
                  {row.mine?.status === "Active"
                    ? "Acknowledged"
                    : "Mark as read / completed"}
                </button>
              )}
            {row.can_manage && (
              <button
                disabled={busy}
                onClick={() => run(() => responsePage(row))}
              >
                {t("View responses")}
              </button>
            )}
            {kind === "FORUM" && (
              <Discussion
                row={row}
                canSubmit={canSubmit}
                busy={busy}
                run={run}
              />
            )}
            {kind === "MAILING_GROUP" &&
              permissions.includes("message") &&
              row.status === "Published" && (
                <MailingMessage row={row} busy={busy} run={run} />
              )}
          </article>
        ))}
      {!rows.length && <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-current/20 p-8 text-center"><Inbox size={28} className="opacity-60" aria-hidden="true"/><p className="m-0!">{t("No records available.")}</p></div>}
      {kind !== "BIRTHDAY" && (offset > 0 || rows.length >= 25) && (
        <div className="flex flex-wrap justify-end gap-2">
          <button
            disabled={busy || offset === 0}
            onClick={() => {
              setOffset(Math.max(0, offset - 25));
            }}
          >
            {t("Previous")}
          </button>
          <button
            disabled={busy || rows.length < 25}
            onClick={() => setOffset(offset + 25)}
          >
            {t("Next")}
          </button>
        </div>
      )}
      {media && (
        <section aria-label={t("Attachment viewer")}>
          <h2>{media.name}</h2>
          <button
            onClick={() => {
              URL.revokeObjectURL(mediaURL.current);
              mediaURL.current = null;
              setMedia(null);
            }}
          >
            {t("Close attachment")}
          </button>
          {media.mime.startsWith("image/") ? (
            <img
              alt={media.name}
              src={media.url}
              style={{ maxWidth: "100%" }}
            />
          ) : media.mime === "video/mp4" ? (
            <video
              src={media.url}
              controls
              playsInline
              style={{ maxWidth: "100%" }}
            />
          ) : (
            <iframe
              title={t("Circular preview")}
              sandbox=""
              src={media.url}
              style={{ width: "100%", height: 500 }}
            />
          )}
        </section>
      )}
      {responses && (
        <section aria-label={t("Catalogue responses")}>
          <h2>Responses: {responses.row.title}</h2>
          <button onClick={() => setResponses(null)}>{t("Close responses")}</button>
          <div className="table-scroll min-w-0 overflow-x-auto university:rounded-lg! university:border! university:border-current/10! university:max-w-full! university:[&_td]:py-3! school:rounded-lg! school:border! school:border-current/10! school:max-w-full! school:[&_td]:py-3! college:rounded-lg! college:border! college:border-current/10! college:max-w-full! college:[&_td]:py-3!">
            <table>
              <thead>
                <tr>
                  <th>{t("Name")}</th>
                  <th>{t("Status")}</th>
                  <th>{t("Response")}</th>
                  <th>{t("Updated")}</th>
                </tr>
              </thead>
              <tbody>
                {responses.rows.map((r) => (
                  <tr key={r.user_id}>
                    <td>{r.name}</td>
                    <td>{r.status}</td>
                    <td>
                      {r.data.answers?.join("; ") || t("Acknowledged")}
                      {r.data.total
                        ? " · " + t("Score {{score}}/{{total}}", { score: r.data.score, total: r.data.total })
                        : ""}
                    </td>
                    <td>{new Date(r.updated_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            disabled={busy || !responseOffset}
            onClick={() =>
              run(() =>
                responsePage(responses.row, Math.max(0, responseOffset - 25)),
              )
            }
          >
            {t("Previous responses")}
          </button>
          <button
            disabled={busy || responses.rows.length < 25}
            onClick={() =>
              run(() => responsePage(responses.row, responseOffset + 25))
            }
          >
            {t("Next responses")}
          </button>
        </section>
      )}
    </section>
  );
}
function Questionnaire({ row, busy, submit }) {
  const [answers, setAnswers] = useState(() =>
    row.data.questions.map((_, i) => row.mine?.data.answers?.[i] || ""),
  );
  return (
    <form
      className="record-form min-w-0 university:grid! university:grid-cols-1! university:md:grid-cols-2! university:gap-4! university:[&>label]:min-w-0! university:[&>label:has(textarea)]:col-span-full! university:[&>button]:w-auto! university:[&>button]:justify-self-end! university:[&>button]:col-span-full! school:grid! school:grid-cols-1! school:md:grid-cols-2! school:gap-4! school:[&>label]:min-w-0! school:[&>label:has(textarea)]:col-span-full! school:[&>button]:w-auto! school:[&>button]:justify-self-end! school:[&>button]:col-span-full! college:grid! college:grid-cols-1! college:md:grid-cols-2! college:gap-4! college:[&>label]:min-w-0! college:[&>label:has(textarea)]:col-span-full! college:[&>button]:w-auto! college:[&>button]:justify-self-end! college:[&>button]:col-span-full!"
      onSubmit={(e) => {
        e.preventDefault();
        submit(answers);
      }}
    >
      <h3>
        {t(row.kind === "SURVEY" ? "Submit feedback" : "Practice questions")}
      </h3>
      {row.kind === "SURVEY" && (
        <p>
          {t("Your response and account name are visible only to the organizer and scoped administrators. Responses are not anonymous.")}
        </p>
      )}
      {row.data.questions.map((q, i) => (
        <label key={i}>
          {q.prompt}
          {q.choices.length ? (
            <select
              required
              value={answers[i]}
              onChange={(e) =>
                setAnswers((old) =>
                  old.map((x, j) => (j === i ? e.target.value : x)),
                )
              }
            >
              <option value="">{t("Choose an answer")}</option>
              {q.choices.map((x, j) => (
                <option key={j} value={x}>
                  {x}
                </option>
              ))}
            </select>
          ) : (
            <textarea
              required
              maxLength={2000}
              value={answers[i]}
              onChange={(e) =>
                setAnswers((old) =>
                  old.map((x, j) => (j === i ? e.target.value : x)),
                )
              }
            />
          )}
        </label>
      ))}
      <button disabled={busy}>{t("Submit answers")}</button>
      {row.mine?.data.total && (
        <p>
          {t("Latest score: {{score}} / {{total}}", { score: row.mine.data.score, total: row.mine.data.total })}
        </p>
      )}
    </form>
  );
}
function Discussion({ row, canSubmit, busy, run }) {
  const [posts, setPosts] = useState([]),
    [body, setBody] = useState(""),
    [parent, setParent] = useState(""),
    [offset, setOffset] = useState(0),
    [error, setError] = useState("");
  async function refresh(page = offset) {
    try {
      setPosts(
        (
          await api.get(`${apiRoot}/items/${row.id}/posts`, {
            params: { offset: page, limit: 25 },
          })
        ).data,
      );
      setError("");
    } catch {
      setError(t("Unable to load replies"));
    }
  }
  useEffect(() => {
    refresh();
  }, [row.id, offset]);
  return (
    <section aria-label={t("Discussion replies")}>
      <h3>{t("Discussion")}</h3>
      {error && <p role="alert">{error}</p>}
      {posts.map((p) => (
        <article key={p.id}>
          <strong>{p.author}</strong>
          {p.parent_id && <small> · {t("Reply to #{{id}}", { id: p.parent_id })}</small>}
          <p className="whitespace-pre-wrap">{p.body}</p>
          {canSubmit &&
            row.status === "Published" &&
            p.body !== "[Removed]" && (
              <button disabled={busy} onClick={() => setParent(String(p.id))}>
                {t("Reply to #{{id}}", { id: p.id })}
              </button>
            )}
          {p.can_remove && p.body !== "[Removed]" && (
            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await api.delete(`${apiRoot}/items/${row.id}/posts/${p.id}`);
                  await refresh();
                })
              }
            >
              {t("Remove reply #{{id}}", { id: p.id })}
            </button>
          )}
        </article>
      ))}
      {canSubmit && row.status === "Published" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              await api.post(`${apiRoot}/items/${row.id}/posts`, {
                body,
                parent_id: parent ? Number(parent) : null,
              });
              setBody("");
              setParent("");
              await refresh();
            });
          }}
        >
          {parent && (
            <p>
              {t("Replying to #{{id}}", { id: parent })}{" "}
              <button type="button" onClick={() => setParent("")}>
                {t("Cancel reply target")}
              </button>
            </p>
          )}
          <label>
            {t("Your reply")}
            <textarea
              required
              maxLength={4000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </label>
          <button disabled={busy || !body.trim()}>{t("Post reply")}</button>
        </form>
      )}
      <button
        disabled={busy || offset === 0}
        onClick={() => setOffset(Math.max(0, offset - 25))}
      >
        {t("Previous replies")}
      </button>
      <button
        disabled={busy || posts.length < 25}
        onClick={() => setOffset(offset + 25)}
      >
        {t("Next replies")}
      </button>
    </section>
  );
}
function MailingMessage({ row, busy, run }) {
  const [title, setTitle] = useState(""),
    [body, setBody] = useState(""),
    [email, setEmail] = useState(false);
  return (
    <form
      className="record-form min-w-0 university:grid! university:grid-cols-1! university:md:grid-cols-2! university:gap-4! university:[&>label]:min-w-0! university:[&>label:has(textarea)]:col-span-full! university:[&>button]:w-auto! university:[&>button]:justify-self-end! university:[&>button]:col-span-full! school:grid! school:grid-cols-1! school:md:grid-cols-2! school:gap-4! school:[&>label]:min-w-0! school:[&>label:has(textarea)]:col-span-full! school:[&>button]:w-auto! school:[&>button]:justify-self-end! school:[&>button]:col-span-full! college:grid! college:grid-cols-1! college:md:grid-cols-2! college:gap-4! college:[&>label]:min-w-0! college:[&>label:has(textarea)]:col-span-full! college:[&>button]:w-auto! college:[&>button]:justify-self-end! college:[&>button]:col-span-full!"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          await api.post(`${apiRoot}/items/${row.id}/message`, {
            title,
            body,
            channels: email ? ["email"] : [],
          });
          setTitle("");
          setBody("");
        });
      }}
    >
      <h3>{t("Send to mailing group")}</h3>
      <label>
        {t("Message subject")}
        <input
          required
          maxLength={180}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <label>
        {t("Message")}
        <textarea
          required
          maxLength={4000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={email}
          onChange={(e) => setEmail(e.target.checked)}
        />{" "}
        {t("Also queue email for recipients who opted in")}
      </label>
      <button disabled={busy}>{t("Send group message")}</button>
    </form>
  );
}
