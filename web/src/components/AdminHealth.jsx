import React, { useEffect, useState } from "react";
import * as backend from "../backend-adapters.js";
export default function AdminHealth({ ui }) {
  const [d, setD] = useState(null),
    [err, setErr] = useState(""),
    [tab, setTab] = useState("VISITS"),
    [profile, setProfile] = useState({
      person_user_id: "",
      blood_group: "",
      allergies: "",
      medical_conditions: "",
      emergency_contact_name: "",
      emergency_contact_phone: "",
      notes: "",
    }),
    [visit, setVisit] = useState({
      person_user_id: "",
      visit_type: "GENERAL",
      complaint: "",
      action_taken: "",
      disposition: "RETURNED",
    });
  const load = () =>
    backend.health
      .overview()
      .then((r) => {
        setD(r.data);
        setErr("");
      })
      .catch((e) =>
        setErr(e?.response?.data?.detail || "Unable to load health records."),
      );
  useEffect(() => {
    load();
  }, []);
  const save = async (path, payload, reset) => {
    try {
      await backend.health.save(path, {
        ...payload,
        person_user_id: Number(payload.person_user_id),
      });
      reset();
      load();
    } catch (e) {
      setErr(e?.response?.data?.detail || "Unable to save health record.");
    }
  };
  const s = d?.summary || {};
  return (
    <div>
      <section className="module-context college:rounded-2xl! college:bg-linear-to-br! college:from-[#4c1d95]! college:via-[#6d28d9]! college:to-[#5b21b6]! college:p-5! college:mb-4! college:text-white! college:[&_h1]:text-white! college:[&_p]:text-violet-100! college:[&_.eyebrow]:text-violet-100!">
        <div>
          <span className="eyebrow">{ui.label} • Institution Admin</span>
          <h1>Health</h1>
          <p>
            Restricted institution health register for student and teacher
            profiles and campus health visits.
          </p>
        </div>
      </section>
      {err && <div className="error">{err}</div>}
      {d && (
        <>
          <div className="module-kpis min-w-0 grid! grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]! gap-4! college:[&>article]:rounded-xl! college:[&>article]:border! college:[&>article]:border-current/10! college:[&>article]:border-t-4! college:[&>article]:border-t-violet-400! college:[&>article]:shadow-sm!">
            <article>
              <small>Health Profiles</small>
              <strong>{s.health_profiles}</strong>
            </article>
            <article>
              <small>Recent Visits</small>
              <strong>{s.visits}</strong>
            </article>
            <article>
              <small>Emergency Contacts</small>
              <strong>{s.emergency_contacts}</strong>
            </article>
            <article>
              <small>Referred</small>
              <strong>{s.referred}</strong>
            </article>
            <article>
              <small>Sent Home</small>
              <strong>{s.sent_home}</strong>
            </article>
          </div>
          <div className="setup-grid">
            <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
              <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
                <b>Create / Update Health Profile</b>
              </div>
              <form
                className="form-grid college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3! college:[&>button]:rounded-full!"
                onSubmit={(e) => {
                  e.preventDefault();
                  save("records", profile, () =>
                    setProfile({
                      person_user_id: "",
                      blood_group: "",
                      allergies: "",
                      medical_conditions: "",
                      emergency_contact_name: "",
                      emergency_contact_phone: "",
                      notes: "",
                    }),
                  );
                }}
              >
                <select
                  required
                  value={profile.person_user_id}
                  onChange={(e) => {
                    const id = e.target.value,
                      r = d.records.find(
                        (x) => String(x.person_user_id) === String(id),
                      );
                    setProfile(
                      r
                        ? {
                            person_user_id: id,
                            blood_group: r.blood_group || "",
                            allergies: r.allergies || "",
                            medical_conditions: r.medical_conditions || "",
                            emergency_contact_name:
                              r.emergency_contact_name || "",
                            emergency_contact_phone:
                              r.emergency_contact_phone || "",
                            notes: r.notes || "",
                          }
                        : {
                            person_user_id: id,
                            blood_group: "",
                            allergies: "",
                            medical_conditions: "",
                            emergency_contact_name: "",
                            emergency_contact_phone: "",
                            notes: "",
                          },
                    );
                  }}
                >
                  <option value="">Student / Teacher</option>
                  {d.people.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name} — {x.role}
                    </option>
                  ))}
                </select>
                <select
                  value={profile.blood_group}
                  onChange={(e) =>
                    setProfile({ ...profile, blood_group: e.target.value })
                  }
                >
                  <option value="">Blood group — not recorded</option>
                  {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map(
                    (x) => (
                      <option key={x} value={x}>
                        {x}
                      </option>
                    ),
                  )}
                </select>
                <input
                  value={profile.allergies}
                  onChange={(e) =>
                    setProfile({ ...profile, allergies: e.target.value })
                  }
                  placeholder="Allergies"
                />
                <input
                  value={profile.medical_conditions}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      medical_conditions: e.target.value,
                    })
                  }
                  placeholder="Medical conditions"
                />
                <input
                  value={profile.emergency_contact_name}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      emergency_contact_name: e.target.value,
                    })
                  }
                  placeholder="Emergency contact name"
                />
                <input
                  value={profile.emergency_contact_phone}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      emergency_contact_phone: e.target.value,
                    })
                  }
                  placeholder="Emergency contact phone"
                />
                <input
                  value={profile.notes}
                  onChange={(e) =>
                    setProfile({ ...profile, notes: e.target.value })
                  }
                  placeholder="Notes"
                />
                <button>Save Profile</button>
              </form>
            </section>
            <section className="panel min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
              <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
                <b>Record Health Visit</b>
              </div>
              <form
                className="form-grid college:rounded-xl! college:border! college:border-current/10! college:p-4! college:gap-3! college:[&>button]:rounded-full!"
                onSubmit={(e) => {
                  e.preventDefault();
                  save("visits", visit, () =>
                    setVisit({
                      person_user_id: "",
                      visit_type: "GENERAL",
                      complaint: "",
                      action_taken: "",
                      disposition: "RETURNED",
                    }),
                  );
                }}
              >
                <select
                  required
                  value={visit.person_user_id}
                  onChange={(e) =>
                    setVisit({ ...visit, person_user_id: e.target.value })
                  }
                >
                  <option value="">Student / Teacher</option>
                  {d.people.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name} — {x.role}
                    </option>
                  ))}
                </select>
                <input
                  value={visit.visit_type}
                  onChange={(e) =>
                    setVisit({ ...visit, visit_type: e.target.value })
                  }
                  placeholder="Visit type"
                />
                <input
                  required
                  value={visit.complaint}
                  onChange={(e) =>
                    setVisit({ ...visit, complaint: e.target.value })
                  }
                  placeholder="Complaint / reason"
                />
                <input
                  value={visit.action_taken}
                  onChange={(e) =>
                    setVisit({ ...visit, action_taken: e.target.value })
                  }
                  placeholder="Action taken"
                />
                <select
                  value={visit.disposition}
                  onChange={(e) =>
                    setVisit({ ...visit, disposition: e.target.value })
                  }
                >
                  <option>RETURNED</option>
                  <option>SENT_HOME</option>
                  <option>REFERRED</option>
                </select>
                <button>Record Visit</button>
              </form>
            </section>
          </div>
          <section className="panel structure-table min-w-0! h-auto! rounded-xl! border! border-current/10! p-4!">
            <div className="panel-title flex items-center justify-between flex-wrap! gap-3! college:border-b! college:border-current/10! college:pb-3! college:mb-3!">
              <b>Health Register</b>
              <select value={tab} onChange={(e) => setTab(e.target.value)}>
                <option value="VISITS">Visits</option>
                <option value="PROFILES">Profiles</option>
              </select>
            </div>
            <div className="table-scroll min-w-0 max-w-full! overflow-x-auto! rounded-lg! border! border-current/10! [&_td]:py-3! college:[&_th]:bg-violet-500/5! college:[&_tbody_tr:hover]:bg-violet-500/5!">
              {tab === "VISITS" ? (
                <table>
                  <thead>
                    <tr>
                      <th>Person</th>
                      <th>Campus</th>
                      <th>Type</th>
                      <th>Complaint</th>
                      <th>Action</th>
                      <th>Disposition</th>
                      <th>Visited</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.visits.map((x) => (
                      <tr key={x.id}>
                        <td>
                          <b>{x.person_name}</b>
                          <br />
                          <small>{x.person_role}</small>
                        </td>
                        <td>{x.campus_id}</td>
                        <td>{x.visit_type}</td>
                        <td>{x.complaint}</td>
                        <td>{x.action_taken || "—"}</td>
                        <td>{x.disposition}</td>
                        <td>{new Date(x.visited_at).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Person</th>
                      <th>Campus</th>
                      <th>Blood Group</th>
                      <th>Allergies</th>
                      <th>Conditions</th>
                      <th>Emergency Contact</th>
                      <th>Updated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.records.map((x) => (
                      <tr key={x.id}>
                        <td>
                          <b>{x.person_name}</b>
                          <br />
                          <small>{x.person_role}</small>
                        </td>
                        <td>{x.campus_id}</td>
                        <td>{x.blood_group || "—"}</td>
                        <td>{x.allergies || "—"}</td>
                        <td>{x.medical_conditions || "—"}</td>
                        <td>
                          {x.emergency_contact_name || "—"}
                          <br />
                          <small>{x.emergency_contact_phone || ""}</small>
                        </td>
                        <td>{new Date(x.updated_at).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
