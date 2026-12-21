import { Wallet, Receipt } from "lucide-react";
import { t } from "../i18n.js";
import React, { useEffect, useState } from "react";
import { api } from "../api";
import { session } from "../session.js";
import { saveDownload } from "../downloads.js";
export default function Finance({ user, title }) {
  const staff = ["Institution Admin", "Accounts"].includes(user.role),
    [rows, setRows] = useState([]),
    [students, setStudents] = useState([]),
    [page, setPage] = useState(0),
    [busy, setBusy] = useState(false),
    [msg, setMsg] = useState(""),
    [form, setForm] = useState({
      student_id: "",
      title: "",
      amount_paise: "",
      due_date: "",
    }),
    [refs, setRefs] = useState({}),
    [history, setHistory] = useState(null);
  async function load() {
    setRows(
      (
        await api.get("/api/v1/finance/invoices", {
          params: { offset: page * 50, limit: 50 },
        })
      ).data,
    );
  }
  useEffect(() => {
    let live = true;
    api
      .get("/api/v1/finance/invoices", {
        params: { offset: page * 50, limit: 50 },
      })
      .then((r) => {
        if (live) setRows(r.data);
      })
      .catch(() => {
        if (live) setMsg("Unable to load invoices");
      });
    return () => {
      live = false;
    };
  }, [page]);
  useEffect(() => {
    if (staff)
      api
        .get("/api/v1/finance/students")
        .then((r) => setStudents(r.data))
        .catch(() => setMsg("Unable to load students"));
  }, [staff]);
  async function run(fn) {
    setBusy(true);
    setMsg("");
    try {
      await fn();
      await load();
      setMsg("Saved");
    } catch (e) {
      setMsg(
        typeof e.response?.data?.detail === "string"
          ? e.response.data.detail
          : "Request failed",
      );
    } finally {
      setBusy(false);
    }
  }
  async function refresh(invoice) {
    setBusy(true);
    try {
      const r = await api.post(
        `/api/v1/gateway/invoices/${invoice.id}/refresh`,
      );
      await load();
      setMsg(
        `${t("Payment status")}: ${t(r.data.status)}. ${t("Outstanding")} ₹${(r.data.outstanding_paise / 100).toFixed(2)}`,
      );
    } catch (e) {
      setMsg(e.response?.data?.detail || "Unable to verify payment status");
    } finally {
      setBusy(false);
    }
  }
  async function pay(invoice) {
    const raw = window.prompt(
      t("Payment amount in INR"),
      String(invoice.outstanding_paise / 100),
    );
    if (raw === null) return;
    const amount = Math.round(Number(raw) * 100);
    if (
      !Number.isSafeInteger(amount) ||
      amount <= 0 ||
      amount > invoice.outstanding_paise
    ) {
      setMsg("Invalid payment amount");
      return;
    }
    setBusy(true);
    setMsg("");
    const expected = session.getToken();
    const guard = () => {
      if (!expected || session.getToken() !== expected)
        throw new Error(
          "Session changed. Sign in and refresh payment status before retrying.",
        );
    };
    try {
      guard();
      const { data } = await api.post(
        `/api/v1/gateway/invoices/${invoice.id}/order`,
        { amount_paise: amount },
        { _offlineGuard: guard },
      );
      guard();
      if (
        data.amount !== amount ||
        data.currency !== "INR" ||
        !/^order_[A-Za-z0-9]+$/.test(data.order_id)
      )
        throw new Error("Invalid checkout order");
      if (globalThis.Capacitor?.isNativePlatform?.()) {
        try {
          const plugin = globalThis.Capacitor.Plugins?.AcademyPayments;
          if (!plugin)
            throw new Error("Native checkout unavailable. Update the app.");
          const response = await plugin.open({
            key: data.key,
            order_id: data.order_id,
            amount: data.amount,
            currency: data.currency,
          });
          guard();
          if (response.order_id !== data.order_id)
            throw new Error("Payment order mismatch. Refresh payment status.");
          const r = await api.post(
            `/api/v1/gateway/invoices/${invoice.id}/confirm`,
            response,
            { _offlineGuard: guard },
          );
          setMsg(
            ["Paid", "Partial"].includes(r.data.status)
              ? "Payment verified"
              : "Awaiting capture",
          );
          await load();
        } catch (e) {
          guard();
          try {
            const verified = await api.post(
              `/api/v1/gateway/invoices/${invoice.id}/refresh`,
              {},
              { _offlineGuard: guard },
            );
            guard();
            await load();
            setMsg(
              `Checkout interrupted. Server status: ${verified.data.status}. Outstanding ₹${(verified.data.outstanding_paise / 100).toFixed(2)}`,
            );
          } catch {
            setMsg(
              "Checkout interrupted. Refresh payment status before retrying.",
            );
          }
        } finally {
          setBusy(false);
        }
        return;
      }
      if (!window.Razorpay) {
        await new Promise((resolve, reject) => {
          const s = document.createElement("script");
          s.src = "https://checkout.razorpay.com/v1/checkout.js";
          s.onload = resolve;
          s.onerror = () =>
            reject(new Error("Payment checkout could not be loaded"));
          document.head.appendChild(s);
        });
      }
      guard();
      const checkout = new window.Razorpay({
        key: data.key,
        amount: data.amount,
        currency: data.currency,
        name: "GAINT Academy",
        description: invoice.title,
        order_id: data.order_id,
        handler: async (response) => {
          setBusy(true);
          try {
            guard();
            if (response.razorpay_order_id !== data.order_id)
              throw new Error("Payment order mismatch");
            const r = await api.post(
              `/api/v1/gateway/invoices/${invoice.id}/confirm`,
              {
                order_id: response.razorpay_order_id,
                payment_id: response.razorpay_payment_id,
                signature: response.razorpay_signature,
              },
              { _offlineGuard: guard },
            );
            setMsg(
              ["Paid", "Partial"].includes(r.data.status)
                ? "Payment verified"
                : "Awaiting capture",
            );
            await load();
          } catch (e) {
            setMsg(
              "Confirmation unavailable. Refresh payment status before retrying.",
            );
          } finally {
            setBusy(false);
          }
        },
        modal: {
          ondismiss: () => {
            setMsg("Payment cancelled. Refresh status before retrying.");
            setBusy(false);
          },
        },
      });
      checkout.on("payment.failed", () => {
        setMsg("Payment failed. Refresh payment status before retrying.");
        setBusy(false);
      });
      checkout.open();
    } catch (e) {
      setMsg(
        e.response?.data?.detail || e.message || "Unable to start payment",
      );
      setBusy(false);
    }
  }
  const visibleRows = rows.filter(i => title !== "Receipts" || i.receipt_id || i.paid_paise > 0);
  return (
    <section className="panel finance-workspace grid min-w-0 gap-4 university:rounded-xl! university:min-w-0! university:h-auto! school:rounded-xl! school:min-w-0! school:h-auto! college:rounded-xl! college:min-w-0! college:h-auto!">
      <style>{`.college-web .finance-workspace{display:grid;gap:14px;min-width:0}.college-web .finance-workspace>p[role=status]:empty{display:none}.college-web .finance-workspace form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:12px;align-items:end}.college-web .finance-workspace form label{display:grid;gap:6px;min-width:0}.college-web .finance-workspace form :is(input,select,textarea){width:100%;min-width:0;min-height:44px}.college-web .finance-workspace :is(h2,h3){margin:8px 0;color:var(--c-text)}.college-web .finance-workspace td{overflow-wrap:anywhere}.college-web .finance-workspace td button{margin:3px;min-height:36px}@media(max-width:600px){.college-web .finance-workspace form{grid-template-columns:1fr}}`}</style>
      <h1 className="flex items-center gap-3"><Wallet size={24} aria-hidden="true"/>{t(title)}</h1>
      {msg && <p role="status">{t(msg)}</p>}
      {staff && ["Fees", "Fees & Payments"].includes(title) && (
        <form
          className="record-form grid! grid-cols-1! sm:grid-cols-2! xl:grid-cols-4! gap-4! items-end! university:grid! university:grid-cols-1! university:md:grid-cols-2! university:gap-4! university:[&>label]:min-w-0! university:[&>label:has(textarea)]:col-span-full! university:[&>button]:w-auto! university:[&>button]:col-span-full! university:[&>button]:justify-self-end! school:grid! school:grid-cols-1! school:md:grid-cols-2! school:gap-4! school:[&>label]:min-w-0! school:[&>label:has(textarea)]:col-span-full! school:[&>button]:w-auto! school:[&>button]:col-span-full! school:[&>button]:justify-self-end! college:grid! college:grid-cols-1! college:md:grid-cols-2! college:gap-4! college:[&>label]:min-w-0! college:[&>label:has(textarea)]:col-span-full! college:[&>button]:w-auto! college:[&>button]:col-span-full! college:[&>button]:justify-self-end!"
          onSubmit={(e) => {
            e.preventDefault();
            run(() =>
              api.post("/api/v1/finance/invoices", {
                ...form,
                student_id: Number(form.student_id),
                amount_paise: Number(form.amount_paise),
              }),
            );
          }}
        >
          <label>
            {t("Student")}
            <select
              required
              value={form.student_id}
              onChange={(e) => setForm({ ...form, student_id: e.target.value })}
            >
              <option value="">{t("Select")}</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          {["title", "amount_paise", "due_date"].map((k) => (
            <label key={k}>
              {t(
                k === "amount_paise"
                  ? "Amount in paise (100 = ₹1)"
                  : k.replaceAll("_", " "),
              )}
              <input
                required
                type={
                  k === "due_date"
                    ? "date"
                    : k === "amount_paise"
                      ? "number"
                      : "text"
                }
                min={k === "amount_paise" ? 1 : undefined}
                value={form[k]}
                onChange={(e) => setForm({ ...form, [k]: e.target.value })}
              />
            </label>
          ))}
          <button className="w-auto! justify-self-end sm:col-span-2 xl:col-span-4" disabled={busy}>{t("Create invoice")}</button>
        </form>
      )}
      {visibleRows.length ? <div className="table-scroll min-w-0 overflow-x-auto university:rounded-lg! university:border! university:border-current/10! university:max-w-full! university:[&_td]:py-3! school:rounded-lg! school:border! school:border-current/10! school:max-w-full! school:[&_td]:py-3! college:rounded-lg! college:border! college:border-current/10! college:max-w-full! college:[&_td]:py-3!">
        <table>
          <thead>
            <tr>
              <th>{t("Invoice")}</th>
              <th>{t("Student")}</th>
              <th>{t("Amount")}</th>
              <th>{t("Due date")}</th>
              <th>{t("Status")}</th>
              <th>{t("Receipt / payment")}</th>
            </tr>
          </thead>
          <tbody>
            {rows
              .filter(
                (i) => title !== "Receipts" || i.receipt_id || i.paid_paise > 0,
              )
              .map((i) => (
                <tr key={i.id}>
                  <td>{i.title}</td>
                  <td>
                    {students.find((s) => s.id === i.student_id)?.name ||
                      i.student_id}
                  </td>
                  <td>
                    {(i.amount_paise / 100).toLocaleString("en-IN", {
                      style: "currency",
                      currency: "INR",
                    })}
                  </td>
                  <td>{i.due_date}</td>
                  <td>
                    {t(i.status)}
                    <button
                      disabled={busy}
                      onClick={() =>
                        run(async () =>
                          setHistory({
                            invoice: i.id,
                            rows: (
                              await api.get(
                                `/api/v1/gateway/invoices/${i.id}/transactions`,
                              )
                            ).data,
                          }),
                        )
                      }
                    >
                      {t("Transactions")}
                    </button>
                    {staff && i.status !== "Paid" && (
                      <button
                        disabled={busy}
                        onClick={() =>
                          run(() =>
                            api.post(
                              `/api/v1/gateway/invoices/${i.id}/reconcile`,
                            ),
                          )
                        }
                      >
                        {t("Reconcile gateway")}
                      </button>
                    )}
                  </td>
                  <td>
                    {i.status === "Paid" ? (
                      i.receipt_id ? (
                        <>
                          <span>
                            #{i.receipt_id} — {i.reference}
                          </span>
                          <button
                            disabled={busy}
                            onClick={() =>
                              run(async () => {
                                const r = await api.get(
                                  `/api/v1/gateway/invoices/${i.id}/receipt.pdf`,
                                  { responseType: "blob" },
                                );
                                await saveDownload(
                                  r.data,
                                  `receipt-${i.receipt_id}.pdf`,
                                  {
                                    expectedToken:
                                      r.config?.headers?.Authorization?.replace(
                                        /^Bearer /,
                                        "",
                                      ),
                                  },
                                );
                              })
                            }
                          >
                            {t("Download receipt")}
                          </button>
                          {globalThis.Capacitor?.getPlatform?.() === "ios" && (
                            <button
                              disabled={busy}
                              onClick={() =>
                                run(async () => {
                                  const r = await api.get(
                                    `/api/v1/gateway/invoices/${i.id}/receipt.pdf`,
                                    { responseType: "blob" },
                                  );
                                  await saveDownload(
                                    r.data,
                                    `receipt-${i.receipt_id}.pdf`,
                                    {
                                      action: "share",
                                      expectedToken:
                                        r.config?.headers?.Authorization?.replace(
                                          /^Bearer /,
                                          "",
                                        ),
                                    },
                                  );
                                })
                              }
                            >
                              {t("Share receipt")}
                            </button>
                          )}
                        </>
                      ) : (
                        <button
                          disabled={busy}
                          onClick={() =>
                            run(async () =>
                              setHistory({
                                invoice: i.id,
                                rows: (
                                  await api.get(
                                    `/api/v1/gateway/invoices/${i.id}/transactions`,
                                  )
                                ).data,
                              }),
                            )
                          }
                        >
                          {t("View payment receipts")}
                        </button>
                      )
                    ) : staff &&
                      (i.status === "Partial" || i.adjusted_paise) ? (
                      t("Use Accounts ledger")
                    ) : staff && title !== "Receipts" ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (
                            window.confirm(
                              t(
                                "Confirm full payment was independently received?",
                              ),
                            )
                          )
                            run(() =>
                              api.post(
                                "/api/v1/finance/invoices/" + i.id + "/receipt",
                                { reference: refs[i.id] },
                              ),
                            );
                        }}
                      >
                        <input
                          required
                          placeholder={t("Verified payment reference")}
                          value={refs[i.id] || ""}
                          onChange={(e) =>
                            setRefs({ ...refs, [i.id]: e.target.value })
                          }
                        />
                        <button disabled={busy}>
                          {t("Record received payment")}
                        </button>
                      </form>
                    ) : (
                      <>
                        <button disabled={busy} onClick={() => pay(i)}>
                          {t("Pay securely")}
                        </button>
                        <button disabled={busy} onClick={() => refresh(i)}>
                          {t("Refresh payment status")}
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div> : <div className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-current/20 p-5 text-center"><Receipt size={28} aria-hidden="true"/>{t("No records available.")}</div>}
      {(page>0 || rows.length>=50) && <div className="flex flex-wrap justify-end gap-2"><button className="w-auto!" disabled={busy || !page} onClick={() => setPage((p) => p - 1)}>
        {t("Previous")}
      </button>
      <button
        className="w-auto!" disabled={busy || rows.length < 50}
        onClick={() => setPage((p) => p + 1)}
      >
        {t("Next")}
      </button>
      </div>}
      {history && (
        <section>
          <h2>
            {t("Transaction history — invoice")} {history.invoice}
          </h2>
          <button onClick={() => setHistory(null)}>{t("Close history")}</button>
          {!history.rows.length && <p>{t("No recorded transactions")}</p>}
          {history.rows.map((tx) => (
            <article key={tx.reference}>
              <p>
                {tx.reference} · {t(tx.method)} · ₹
                {(tx.amount_paise / 100).toFixed(2)} · {t(tx.status)}
              </p>
              <p>{tx.created_at}</p>
              {tx.id && (
                <button
                  onClick={() =>
                    run(async () => {
                      const r = await api.get(
                        `/api/v1/finance/payments/${tx.id}/receipt.pdf`,
                        { responseType: "blob" },
                      );
                      await saveDownload(r.data, `receipt-${tx.id}.pdf`, {
                        action:
                          globalThis.Capacitor?.getPlatform?.() === "android"
                            ? "save"
                            : undefined,
                        expectedToken:
                          r.config?.headers?.Authorization?.replace(
                            /^Bearer /,
                            "",
                          ),
                      });
                    })
                  }
                >
                  {t("Download transaction receipt")}
                </button>
              )}
              {(tx.refunds || []).map((r, n) => (
                <p key={n}>
                  {t("Refund")} ₹{(r.amount_paise / 100).toFixed(2)} —{" "}
                  {t(r.status)}
                </p>
              ))}
            </article>
          ))}
        </section>
      )}
    </section>
  );
}
