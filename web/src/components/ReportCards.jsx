import { t } from "../i18n.js";
import React, { useEffect, useState } from "react";
import { api } from "../api";
import { saveDownload, printContent } from "../downloads.js";
export default function ReportCards({ gid, termId }) {
  return (
    <ReportCardContent
      key={`${gid}:${termId ?? ""}`}
      gid={gid}
      termId={termId}
    />
  );
}
function ReportCardContent({ gid, termId }) {
  const [cards, setCards] = useState([]),
    [selected, setSelected] = useState(""),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [downloading, setDownloading] = useState(false);
  useEffect(() => {
    let live = true;
    const controller = new AbortController();
    api
      .get("/api/v1/academic/groups/" + gid + "/report-cards", {
        signal: controller.signal,
        params: { term_id: termId },
      })
      .then((r) => {
        if (live) {
          setCards(r.data);
          setSelected(String(r.data[0]?.student_id || ""));
        }
      })
      .catch(() => {
        if (live) setError("Unable to load report cards");
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
      controller.abort();
    };
  }, [gid, termId]);
  const c = cards.find((x) => String(x.student_id) === selected);
  async function download() {
    if (!c || downloading) return;
    setDownloading(true);
    setError("");
    try {
      const response = await api.get(
        "/api/v1/academic/groups/" +
          gid +
          "/report-cards/" +
          c.student_id +
          "/pdf",
        { responseType: "blob", params: { term_id: termId } },
      );
      await saveDownload(
        response.data,
        "report-card-" + c.student_id + ".pdf",
        {
          expectedToken: response.config?.headers?.Authorization?.replace(
            /^Bearer /,
            "",
          ),
        },
      );
    } catch (error) {
      setError(error.message || "Unable to download report card");
    } finally {
      setDownloading(false);
    }
  }
  async function print() {
    if (downloading) return;
    setDownloading(true);
    setError("");
    try {
      await printContent(document.getElementById("academy-report-card"), {
        title: t("Academic report card"),
      });
    } catch (error) {
      setError(error.message || "Unable to print report card");
    } finally {
      setDownloading(false);
    }
  }

  return (
 <section className="panel college-reportcards-detail min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!"><style>{`.college-web .college-reportcards-detail{display:grid;gap:12px;min-width:0}.college-web .college-reportcards-detail>p[role=status]:empty{display:none}.college-web .college-reportcards-detail .record-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:12px;align-items:end}.college-web .college-reportcards-detail .record-form :is(h2,h3,fieldset){grid-column:1/-1}.college-web .college-reportcards-detail label{min-width:0;overflow-wrap:anywhere}.college-web .college-reportcards-detail :is(input:not([type=checkbox]):not([type=radio]),select,textarea){max-width:100%;min-width:0;min-height:44px}.college-web .college-reportcards-detail .table-scroll{overflow:auto;max-width:100%}.college-web .college-reportcards-detail td button{margin:3px}.college-web .college-reportcards-detail>button{justify-self:start}.college-web .college-reportcards-detail :is(h1,h2,h3){color:var(--c-text)}@media(max-width:600px){.college-web .college-reportcards-detail .record-form{grid-template-columns:1fr}}`}</style>
      <h2 className="college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:text-white! college:[&_h1]:text-white!">{t("Report cards")}</h2>
      {error && <p role="alert">{t(error)}</p>}
      {loading ? (
        <p>{t("Loading report cards…")}</p>
      ) : !cards.length ? (
        <p className="college:rounded-xl college:border college:border-dashed college:border-current/20 college:p-6 college:text-center">{t("No published exam marks available.")}</p>
      ) : (
        <>
          <label>
            {t("Student")}
            <select
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
            >
              {cards.map((x) => (
                <option key={x.student_id} value={x.student_id}>
                  {x.student_name}
                </option>
              ))}
            </select>
          </label>
          {c && (
            <>
              <div id="academy-report-card">
                <h2>{c.institution}</h2>
                <h3>{t("Academic report card — published exams")}</h3>
                <p>
                  {c.student_name} | {t("Student ID")}: {c.student_id}
                </p>
                <p>
                  {c.group} | {c.academic_year} | {c.term}
                </p>
                <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3!">
                  <table>
                    <thead>
                      <tr>
                        <th>{t("Subject")}</th>
                        <th>{t("Exam")}</th>
                        <th>{t("Date")}</th>
                        <th>{t("Marks / 100")}</th>
                        <th>{t("Feedback")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {c.rows.map((x, i) => (
                        <tr key={i}>
                          <td>{x.subject}</td>
                          <td>{x.exam}</td>
                          <td>{x.day}</td>
                          <td>{x.marks}</td>
                          <td>{x.feedback}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p>
                  {t("Total")}: {c.total} / {c.maximum} | {t("Percentage")}:{" "}
                  {c.percentage}% |{t("Grade")}: {c.grade}
                </p>
                <p>
                  {t(
                    "Based on published exams only. Equal weighting; provisional grading scale.",
                  )}
                </p>
              </div>
              <button className="college:rounded-full!" disabled={downloading} onClick={print}>
                {t("Print / Save as PDF")}
              </button>
              <button disabled={downloading} onClick={download}>
                {t(downloading ? "Downloading…" : "Download PDF")}
              </button>
            </>
          )}
        </>
      )}
    </section>
  );
}
