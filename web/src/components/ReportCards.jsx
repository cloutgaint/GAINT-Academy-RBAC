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
    <section className="panel">
      <h2>{t("Report cards")}</h2>
      {error && <p role="alert">{t(error)}</p>}
      {loading ? (
        <p>{t("Loading report cards…")}</p>
      ) : !cards.length ? (
        <p>{t("No published exam marks available.")}</p>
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
                <div className="table-scroll">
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
              <button disabled={downloading} onClick={print}>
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
