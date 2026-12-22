// Adapters for screens written against routes the backend never shipped.
// Each function calls only routes the FastAPI backend serves and resolves to
// `{ data }` in the shape the calling screen already renders. Where the backend
// has no equivalent, the function rejects with a 501-style error whose
// `response.data.detail` the screens show as their existing error state.
import { api } from "./api";

const ok = (data) => ({ data });

export function unavailable(feature) {
  const detail = `${feature} is not provided by the backend.`;
  const error = new Error(detail);
  error.response = { status: 501, data: { detail } };
  return Promise.reject(error);
}

const list = (value) => (Array.isArray(value) ? value : []);
const get = async (path, config) => (await api.get(path, config)).data;

let meFlight = null;
export async function me() {
  meFlight ||= get("/api/v1/auth/me").catch((error) => {
    meFlight = null;
    throw error;
  });
  return meFlight;
}

// ---- People (GET /api/v1/users is campus-scoped for campus-bound roles) ----
const STAFF_EXCLUDED = new Set(["Student", "Parent / Guardian"]);
export async function people() {
  return list(await get("/api/v1/users"));
}
const tally = (rows) => ({
  total: rows.length,
  active: rows.filter((row) => row.is_active).length,
});

// ---- Workflow-backed collections (/api/v1/workflows/{kind}) ----
async function workflows(kind) {
  return list(await get(`/api/v1/workflows/${kind}`));
}
const createWorkflow = (kind, body) =>
  api.post(`/api/v1/workflows/${kind}`, body);
const updateWorkflow = (kind, id, body) =>
  api.put(`/api/v1/workflows/${kind}/${id}`, body);
async function workflow(kind, id) {
  const row = (await workflows(kind)).find(
    (item) => String(item.id) === String(id),
  );
  if (!row) {
    const error = new Error("Record not found");
    error.response = { status: 404, data: { detail: "Record not found" } };
    throw error;
  }
  return row;
}
const mapStatus = (table, value, fallback) =>
  table[value] ?? table[String(value || "").toUpperCase()] ?? fallback;
const invert = (table) =>
  Object.fromEntries(Object.entries(table).map(([k, v]) => [v, k]));

// Events
const EVENT_STATUS = {
  DRAFT: "Draft",
  PUBLISHED: "Published",
  CANCELLED: "Cancelled",
  COMPLETED: "Completed",
};
const eventRow = (row) => ({
  id: row.id,
  title: row.title,
  description: row.details,
  event_type: row.data.event_type || "General",
  venue: row.data.venue || "",
  audience_role: row.data.audience_role || "ALL",
  registration_required: Boolean(row.data.registration_required),
  registration_deadline: row.data.registration_deadline || null,
  starts_at: row.starts_at,
  ends_at: row.ends_at,
  status: mapStatus(invert(EVENT_STATUS), row.status, row.status.toUpperCase()),
  created_at: row.created_at,
});
export const events = {
  list: async () => ok((await workflows("EVENT")).map(eventRow)),
  create: (form) =>
    createWorkflow("EVENT", {
      title: form.title,
      details: form.description || "",
      starts_at: form.starts_at || "",
      ends_at: form.ends_at || "",
      status: mapStatus(EVENT_STATUS, form.status, "Published"),
      data: {
        event_type: form.event_type || "General",
        venue: form.venue || "",
        audience_role: form.audience_role || "ALL",
        registration_required: Boolean(form.registration_required),
        registration_deadline: form.registration_deadline || null,
      },
    }),
  update: async (id, form) => {
    const row = await workflow("EVENT", id);
    const changes = { data: { ...row.data } };
    for (const key of ["title", "starts_at", "ends_at"])
      if (key in form) changes[key] = form[key] || "";
    if ("description" in form) changes.details = form.description || "";
    if ("status" in form)
      changes.status = mapStatus(EVENT_STATUS, form.status, row.status);
    for (const key of [
      "event_type",
      "venue",
      "audience_role",
      "registration_required",
      "registration_deadline",
    ])
      if (key in form) changes.data[key] = form[key];
    return updateWorkflow("EVENT", id, changes);
  },
  // Registrations are not modelled by the backend.
  register: () => unavailable("Event registration"),
};

// Grievances
const GRIEVANCE_STATUS = {
  Open: "Pending",
  "In Progress": "Active",
  Resolved: "Resolved",
  Closed: "Completed",
};
const grievanceRow = (row, names = {}) => ({
  id: row.id,
  ticket_no: `GRV-${String(row.id).padStart(5, "0")}`,
  subject: row.title,
  details: row.details,
  description: row.details,
  category: row.data.category || "General",
  priority: row.data.priority || "Normal",
  status: mapStatus(invert(GRIEVANCE_STATUS), row.status, row.status),
  latest_update: row.data.latest_update || "",
  creator_name: names[row.created_by] || `Account #${row.created_by}`,
  created_at: row.created_at,
  updated_at: row.updated_at,
});
async function nameIndex() {
  try {
    return Object.fromEntries(
      (await people()).map((row) => [row.id, row.name]),
    );
  } catch {
    return {};
  }
}
export const grievances = {
  list: async () => {
    const [rows, names] = await Promise.all([
      workflows("GRIEVANCE"),
      nameIndex(),
    ]);
    return ok(rows.map((row) => grievanceRow(row, names)));
  },
  // Students and parents only: the backend restricts GRIEVANCE creation to them.
  create: (form) =>
    createWorkflow("GRIEVANCE", {
      title: form.subject || form.title,
      details: form.description || form.details || "",
      status: "Pending",
      data: {
        category: form.category || "General",
        priority: form.priority || "Normal",
      },
    }),
  update: async (id, form) => {
    const row = await workflow("GRIEVANCE", id);
    return updateWorkflow("GRIEVANCE", id, {
      status: mapStatus(GRIEVANCE_STATUS, form.status, row.status),
      data: {
        ...row.data,
        latest_update:
          form.latest_update ?? form.resolution ?? row.data.latest_update ?? "",
      },
    });
  },
};

// Visitors
const VISITOR_STATUS = {
  CHECKED_IN: "Active",
  CHECKED_OUT: "Completed",
  CANCELLED: "Cancelled",
};
const visitorRow = (row) => ({
  id: row.id,
  name: row.data.visitor_name || row.title,
  phone: row.data.phone || "",
  purpose: row.data.purpose || "",
  person_to_meet: row.data.host || "",
  campus_id: row.data.campus_id,
  checked_in_at: row.data.check_in || row.created_at,
  checked_out_at: row.data.check_out || null,
  status: mapStatus(
    invert(VISITOR_STATUS),
    row.status,
    row.status.toUpperCase(),
  ),
});
export const visitors = {
  list: async () => ok((await workflows("VISITOR")).map(visitorRow)),
  create: (form) =>
    createWorkflow("VISITOR", {
      title: form.name,
      status: "Active",
      data: {
        visitor_name: form.name,
        phone: form.phone || "",
        purpose: form.purpose || "Visit",
        host: form.person_to_meet || "Reception",
        check_in: new Date().toISOString().slice(0, 19),
        ...(form.campus_id ? { campus_id: form.campus_id } : {}),
      },
    }),
  update: async (id, form) => {
    const row = await workflow("VISITOR", id);
    const status = mapStatus(VISITOR_STATUS, form.status, row.status);
    const data = { ...row.data };
    if (status === "Completed" && !data.check_out)
      data.check_out = new Date().toISOString().slice(0, 19);
    for (const [from, to] of [
      ["name", "visitor_name"],
      ["phone", "phone"],
      ["purpose", "purpose"],
      ["person_to_meet", "host"],
    ])
      if (from in form) data[to] = form[from];
    return updateWorkflow("VISITOR", id, { status, data });
  },
};

// Assets and inventory share the ASSET workflow; inventory rows carry `inventory: true`.
const ASSET_STATUS = {
  ACTIVE: "Active",
  INACTIVE: "Cancelled",
  RETIRED: "Completed",
  DISPOSED: "Completed",
};
const assetRow = (row) => ({
  id: row.id,
  name: row.title,
  asset_code: row.data.asset_code,
  item_code: row.data.asset_code,
  category: row.data.category,
  condition: String(row.data.condition || "").toUpperCase(),
  quantity: row.data.quantity,
  minimum_quantity: row.data.minimum_quantity ?? 0,
  location: row.data.location || "",
  assigned_to: row.data.assigned_to || "",
  serial_number: row.data.serial_number || "",
  notes: row.details || "",
  status: mapStatus(invert(ASSET_STATUS), row.status, row.status.toUpperCase()),
  inventory: Boolean(row.data.inventory),
  type: row.data.inventory ? "INVENTORY" : "ASSET",
});
function assetPayload(form, inventory, previous = {}) {
  return {
    asset_code: String(
      form.asset_code || form.item_code || previous.asset_code || "",
    ),
    category: String(form.category || previous.category || "General"),
    condition: String(form.condition || previous.condition || "GOOD"),
    quantity: Math.max(
      1,
      Number.parseInt(form.quantity ?? previous.quantity ?? 1, 10) || 1,
    ),
    minimum_quantity:
      Number(form.minimum_quantity ?? previous.minimum_quantity ?? 0) || 0,
    location: form.location ?? previous.location ?? "",
    assigned_to: form.assigned_to ?? previous.assigned_to ?? "",
    serial_number: form.serial_number ?? previous.serial_number ?? "",
    inventory,
  };
}
function assetCollection(inventory) {
  return {
    list: async () =>
      ok(
        (await workflows("ASSET"))
          .map(assetRow)
          .filter((row) => row.inventory === inventory),
      ),
    create: (form) =>
      createWorkflow("ASSET", {
        title: form.name,
        details: form.notes || "",
        status: mapStatus(ASSET_STATUS, form.status, "Active"),
        data: assetPayload(form, inventory),
      }),
    update: async (id, form) => {
      const row = await workflow("ASSET", id);
      const changes = { data: assetPayload(form, inventory, row.data) };
      if ("name" in form) changes.title = form.name;
      if ("notes" in form) changes.details = form.notes || "";
      if ("status" in form)
        changes.status = mapStatus(ASSET_STATUS, form.status, row.status);
      return updateWorkflow("ASSET", id, changes);
    },
    remove: (id) => api.delete(`/api/v1/workflows/ASSET/${id}`),
  };
}
export const assets = assetCollection(false);
export const inventory = assetCollection(true);

// ---- Campus Admin views ----
export const campus = {
  students: async () =>
    ok((await people()).filter((row) => row.role === "Student")),
  staff: async () =>
    ok((await people()).filter((row) => !STAFF_EXCLUDED.has(row.role))),
  dashboard: async () => {
    const [user, rows] = await Promise.all([me(), people()]);
    return ok({
      campus_id: user.campus_id,
      students: tally(rows.filter((row) => row.role === "Student")),
      staff: tally(rows.filter((row) => !STAFF_EXCLUDED.has(row.role))),
    });
  },
  // Per-session campus attendance is only available per academic group.
  attendance: () => unavailable("Campus-wide attendance summary"),
  transport: async () => {
    const vehicles = list(await get("/api/v1/transport/vehicles"));
    const routes = new Set(vehicles.map((row) => row.route).filter(Boolean));
    // Allocations are write-only in the backend (PUT /transport/allocation).
    return ok({
      summary: {
        routes: routes.size,
        active_routes: routes.size,
        vehicles: vehicles.length,
        active_vehicles: vehicles.length,
        allocations: "—",
      },
      vehicles,
      allocations: [],
    });
  },
  reports: async () => {
    const settle = (promise) =>
      promise.then(
        (value) => value,
        () => null,
      );
    const [
      user,
      rows,
      assetRows,
      eventRows,
      grievanceRows,
      visitorRows,
      vehicles,
    ] = await Promise.all([
      me(),
      people(),
      settle(workflows("ASSET")),
      settle(workflows("EVENT")),
      settle(workflows("GRIEVANCE")),
      settle(workflows("VISITOR")),
      settle(get("/api/v1/transport/vehicles")),
    ]);
    const students = rows.filter((row) => row.role === "Student");
    const staff = rows.filter((row) => !STAFF_EXCLUDED.has(row.role));
    const assetList = list(assetRows).map(assetRow);
    const stock = assetList.filter((row) => row.inventory);
    const fixed = assetList.filter((row) => !row.inventory);
    const vehicleList = list(vehicles);
    return ok({
      campus_id: user.campus_id,
      people: {
        students: students.length,
        active_students: tally(students).active,
        staff: staff.length,
        active_staff: tally(staff).active,
      },
      attendance: { records: "—", present: "—", absent: "—" },
      transport: {
        routes: new Set(vehicleList.map((row) => row.route)).size,
        vehicles: vehicleList.length,
      },
      visitors: {
        total: list(visitorRows).length,
        inside: list(visitorRows).filter((row) => row.status === "Active")
          .length,
      },
      inventory: {
        items: stock.length,
        low_stock: stock.filter((row) => row.quantity <= row.minimum_quantity)
          .length,
      },
      assets: {
        total: fixed.length,
        needs_attention: fixed.filter(
          (row) => !["GOOD", "NEW", "EXCELLENT"].includes(row.condition),
        ).length,
      },
      events: {
        total: list(eventRows).length,
        published: list(eventRows).filter((row) => row.status === "Published")
          .length,
      },
      grievances: {
        total: list(grievanceRows).length,
        open: list(grievanceRows).filter(
          (row) => !["Resolved", "Completed", "Cancelled"].includes(row.status),
        ).length,
        resolved: list(grievanceRows).filter((row) =>
          ["Resolved", "Completed"].includes(row.status),
        ).length,
      },
    });
  },
};

// ---- Institution Admin views ----
const upcoming = (value) => Boolean(value) && new Date(value) >= new Date();
export const admin = {
  events: async () => {
    const rows = (await events.list()).data;
    return ok({
      events: rows.map((row) => ({ ...row, organizer: "", registrations: 0 })),
      summary: {
        events: rows.length,
        published: rows.filter((row) => row.status === "PUBLISHED").length,
        upcoming: rows.filter((row) => upcoming(row.starts_at)).length,
        registration_required: rows.filter((row) => row.registration_required)
          .length,
        registrations: 0,
      },
    });
  },
  grievances: async () => {
    const rows = (await grievances.list()).data;
    return ok({
      grievances: rows.map((row) => ({
        ...row,
        creator_role: "",
        campus_id: null,
      })),
      summary: {
        total: rows.length,
        open: rows.filter((row) => row.status === "Open").length,
        in_progress: rows.filter((row) => row.status === "In Progress").length,
        resolved: rows.filter((row) =>
          ["Resolved", "Closed"].includes(row.status),
        ).length,
        urgent: rows.filter((row) => /urgent|high/i.test(row.priority)).length,
      },
    });
  },
  visitors: async () => {
    const rows = (await visitors.list()).data;
    return ok({
      visitors: rows,
      summary: {
        visitors: rows.length,
        checked_in: rows.filter((row) => row.status === "CHECKED_IN").length,
        checked_out: rows.filter((row) => row.status === "CHECKED_OUT").length,
        campuses: new Set(rows.map((row) => row.campus_id).filter(Boolean))
          .size,
      },
    });
  },
};

// Health: visits use the HEALTH workflow (students only); medical profiles have no backend model.
const DISPOSITIONS = {
  RETURNED: "Completed",
  SENT_HOME: "Completed",
  REFERRED: "Active",
};
export const health = {
  overview: async () => {
    const [rows, everyone] = await Promise.all([workflows("HEALTH"), people()]);
    const names = Object.fromEntries(everyone.map((row) => [row.id, row]));
    const visits = rows.map((row) => ({
      id: row.id,
      person_user_id: row.subject_user_id,
      person_name:
        names[row.subject_user_id]?.name || `Student #${row.subject_user_id}`,
      person_role: "Student",
      campus_id: names[row.subject_user_id]?.campus_id,
      visit_type: row.data.visit_type || "GENERAL",
      complaint: row.data.symptoms,
      action_taken: row.data.care,
      disposition: row.data.disposition || "RETURNED",
      notes: row.details,
      visited_at: row.data.visit_date,
    }));
    return ok({
      people: everyone.filter((row) => row.role === "Student" && row.is_active),
      records: [],
      visits,
      summary: {
        visits: visits.length,
        health_profiles: 0,
        emergency_contacts: 0,
        referred: visits.filter((row) => row.disposition === "REFERRED").length,
        sent_home: visits.filter((row) => row.disposition === "SENT_HOME")
          .length,
      },
    });
  },
  save: (kind, payload) => {
    if (kind !== "visits") return unavailable("Student medical profiles");
    const today = new Date().toISOString().slice(0, 10);
    return createWorkflow("HEALTH", {
      title: `Health visit — ${payload.visit_type || "GENERAL"}`,
      details: payload.notes || "",
      subject_user_id: Number(payload.person_user_id),
      status: DISPOSITIONS[payload.disposition] || "Completed",
      data: {
        visit_date: today,
        symptoms: payload.complaint || "Not recorded",
        care: payload.action_taken || "Not recorded",
        visit_type: payload.visit_type || "GENERAL",
        disposition: payload.disposition || "RETURNED",
      },
    });
  },
};

// Hostel: the backend models allocations only (HOSTEL workflow: building/room/bed per student).
// Hostels and rooms are derived from allocations; creating them separately is not supported.
const roomKey = (building, room) => `${building}::${room}`;
export const hostel = {
  overview: async () => {
    const [rows, everyone] = await Promise.all([workflows("HOSTEL"), people()]);
    const names = Object.fromEntries(everyone.map((row) => [row.id, row]));
    const active = rows.filter(
      (row) => !["Completed", "Cancelled", "Rejected"].includes(row.status),
    );
    const hostels = new Map();
    const rooms = new Map();
    for (const row of rows) {
      const building = row.data.building;
      if (!hostels.has(building))
        hostels.set(building, {
          id: building,
          name: building,
          code: building,
          hostel_type: "GENERAL",
          warden_name: "",
          warden_phone: "",
          status: "ACTIVE",
          campus_id: names[row.subject_user_id]?.campus_id,
        });
      const key = roomKey(building, row.data.room);
      if (!rooms.has(key))
        rooms.set(key, {
          id: key,
          hostel_id: building,
          room_number: row.data.room,
          floor: "",
          room_type: "STANDARD",
          capacity: 0,
          occupied: 0,
          status: "ACTIVE",
        });
    }
    for (const row of active) {
      const room = rooms.get(roomKey(row.data.building, row.data.room));
      room.occupied += 1;
      room.capacity = Math.max(room.capacity, room.occupied);
    }
    const allocations = active.map((row) => ({
      id: row.id,
      hostel_id: row.data.building,
      hostel_name: row.data.building,
      room_id: roomKey(row.data.building, row.data.room),
      room_number: row.data.room,
      bed_number: row.data.bed,
      student_user_id: row.subject_user_id,
      student_name:
        names[row.subject_user_id]?.name || `Student #${row.subject_user_id}`,
      email: names[row.subject_user_id]?.email || "",
      notes: row.details,
      check_in_at: row.created_at,
      status: "ACTIVE",
    }));
    const roomList = [...rooms.values()];
    return ok({
      hostels: [...hostels.values()],
      rooms: roomList,
      allocations,
      students: everyone.filter(
        (row) => row.role === "Student" && row.is_active,
      ),
      campuses: [
        ...new Set(everyone.map((row) => row.campus_id).filter(Boolean)),
      ].map((id) => ({ id, campus_code: id, name: `Campus ${id}` })),
      summary: {
        hostels: hostels.size,
        rooms: roomList.length,
        capacity: roomList.reduce((sum, row) => sum + row.capacity, 0),
        occupied: allocations.length,
        available_beds: 0,
      },
    });
  },
  save: (kind, payload) => {
    if (kind !== "allocations")
      return unavailable(
        kind === "rooms"
          ? "Separate hostel room records"
          : "Separate hostel records",
      );
    const [building, room] = String(payload.room_id || "").includes("::")
      ? String(payload.room_id).split("::")
      : [
          String(payload.hostel_id || ""),
          String(payload.room_number || payload.room_id || ""),
        ];
    return createWorkflow("HOSTEL", {
      title: `Hostel allocation — ${building} ${room}`,
      details: payload.notes || "",
      subject_user_id: Number(payload.student_user_id),
      status: "Active",
      data: { building, room, bed: String(payload.bed_number || "1") },
    });
  },
  updateHostel: () => unavailable("Separate hostel records"),
  updateRoom: () => unavailable("Separate hostel room records"),
  checkout: (id, form) =>
    updateWorkflow("HOSTEL", id, {
      status: "Completed",
      details: form?.notes || "",
    }),
};

// Combined inventory + assets view used by the Institution Admin screen.
export const operations = {
  inventoryAssets: async () => {
    const [stock, fixed, everyone] = await Promise.all([
      inventory.list(),
      assets.list(),
      people().catch(() => []),
    ]);
    const items = stock.data.map((row) => ({
      ...row,
      code: row.item_code,
      low_stock: row.quantity <= row.minimum_quantity,
    }));
    return ok({
      inventory: items,
      assets: fixed.data,
      campuses: [
        ...new Set(everyone.map((row) => row.campus_id).filter(Boolean)),
      ].map((id) => ({ id, campus_code: id, name: `Campus ${id}` })),
      summary: {
        inventory_items: items.length,
        total_quantity: items.reduce(
          (sum, row) => sum + Number(row.quantity || 0),
          0,
        ),
        low_stock: items.filter((row) => row.low_stock).length,
        assets: fixed.data.length,
        active_assets: fixed.data.filter((row) => row.status === "ACTIVE")
          .length,
        attention_assets: fixed.data.filter(
          (row) => !["GOOD", "NEW", "EXCELLENT"].includes(row.condition),
        ).length,
      },
    });
  },
  remove: (kind, id) => (kind === "inventory" ? inventory : assets).remove(id),
};

// Library: /api/v1/operations/library models individual copies (accession + title)
// that are issued to students and returned. Loans are the copies currently out.
const copyRow = (row) => ({
  id: row.id,
  title: row.title,
  book_title: row.title,
  accession_no: row.accession,
  author: "",
  category: "",
  isbn: "",
  edition: "",
  publisher: "",
  language: "",
  publication_year: null,
  resource_type: "Book",
  shelf_location: "",
  status: row.available ? "AVAILABLE" : "ISSUED",
});
const loanRow = (row, names = {}) => ({
  id: row.id,
  book_id: row.id,
  book_title: row.title,
  title: row.title,
  accession_no: row.accession,
  borrower_user_id: row.borrower_id,
  borrower_name:
    names[row.borrower_id]?.name ||
    (row.borrower_id ? `Student #${row.borrower_id}` : ""),
  borrower_role: "Student",
  issued_at: null,
  due_at: row.due_day,
  returned_at: null,
  overdue:
    Boolean(row.due_day) && row.due_day < new Date().toISOString().slice(0, 10),
  fine_amount: 0,
  fine_status: "NONE",
  status: "ISSUED",
});
export const library = {
  overview: async () => {
    const [rows, everyone] = await Promise.all([
      get("/api/v1/operations/library").then(list),
      people().catch(() => []),
    ]);
    const names = Object.fromEntries(everyone.map((row) => [row.id, row]));
    const loans = rows
      .filter((row) => row.borrower_id)
      .map((row) => loanRow(row, names));
    return ok({
      books: rows.map(copyRow),
      loans,
      borrowers: everyone.filter(
        (row) => row.role === "Student" && row.is_active,
      ),
      campuses: [
        ...new Set(everyone.map((row) => row.campus_id).filter(Boolean)),
      ].map((id) => ({ id, campus_code: id, name: `Campus ${id}` })),
      academic_units: [],
      summary: {
        books: rows.length,
        available: rows.filter((row) => row.available).length,
        loans: loans.length,
        active_loans: loans.length,
        overdue: loans.filter((row) => row.overdue).length,
        fines: 0,
      },
    });
  },
  mine: async () => {
    const rows = list(await get("/api/v1/operations/library"));
    const user = await me();
    const loans = rows
      .filter((row) => row.borrower_id === user.id)
      .map((row) => loanRow(row));
    return ok({
      catalogue: rows.map(copyRow),
      loans,
      summary: {
        available: rows.filter((row) => row.available).length,
        active_loans: loans.length,
        overdue: loans.filter((row) => row.overdue).length,
        fines: 0,
      },
    });
  },
  addBook: (form) =>
    api.post("/api/v1/operations/library", {
      accession: String(form.accession_no || "").trim(),
      title: String(form.title || "").trim(),
    }),
  // Copies are immutable apart from circulation.
  updateBook: () => unavailable("Editing library catalogue records"),
  issue: (form) =>
    api.post(`/api/v1/operations/library/${form.book_id}/issue`, {
      student_id: Number(form.borrower_user_id),
      due_day: String(form.due_at || "").slice(0, 10),
    }),
  returnLoan: (id) => api.post(`/api/v1/operations/library/${id}/return`),
};

// ---- Messages (MESSAGE workflow: assigned_to = recipient, subject_user_id = student) ----
async function recipients() {
  return list(await get("/api/v1/workflow-recipients"));
}
const messageRow = (row, names, selfId) => ({
  id: row.id,
  subject: row.title,
  body: row.details,
  sender: names[row.created_by]?.name || `Account #${row.created_by}`,
  sender_role: names[row.created_by]?.role || "",
  sender_user_id: row.created_by,
  recipient: names[row.assigned_to]?.name || `Account #${row.assigned_to}`,
  recipient_role: names[row.assigned_to]?.role || "",
  recipient_user_id: row.assigned_to,
  student_user_id: row.subject_user_id,
  student_name: row.subject_user_id
    ? names[row.subject_user_id]?.name || `Student #${row.subject_user_id}`
    : "",
  status: row.status === "Read" ? "READ" : "SENT",
  direction: row.created_by === selfId ? "SENT" : "RECEIVED",
  created_at: row.created_at,
});
export const messages = {
  list: async () => {
    const [rows, user, everyone, allowed] = await Promise.all([
      workflows("MESSAGE"),
      me(),
      people().catch(() => []),
      recipients().catch(() => []),
    ]);
    const names = Object.fromEntries(
      [
        ...everyone,
        ...allowed,
        { id: user.id, name: user.name, role: user.role },
      ].map((row) => [row.id, row]),
    );
    return {
      rows: rows.map((row) => messageRow(row, names, user.id)),
      recipients: allowed,
      everyone,
      user,
    };
  },
  send: (form) =>
    createWorkflow("MESSAGE", {
      title: form.subject || "Message",
      details: form.body || form.message || "",
      assigned_to: Number(form.recipient_user_id || form.recipient_id),
      subject_user_id: form.student_user_id
        ? Number(form.student_user_id)
        : null,
      status: "Active",
    }),
  update: (id, form) =>
    updateWorkflow("MESSAGE", id, {
      title: form.subject,
      details: form.body,
      assigned_to: Number(form.recipient_user_id),
      subject_user_id: form.student_user_id
        ? Number(form.student_user_id)
        : null,
    }),
  recipients: async () => ok(await recipients()),
};
admin.communication = async () => {
  const { rows, recipients: allowed } = await messages.list();
  return ok({
    messages: rows,
    recipients: allowed,
    summary: {
      messages: rows.length,
      teacher_sent: rows.filter((row) => row.sender_role === "Teacher").length,
      parent_sent: rows.filter((row) => row.sender_role === "Parent / Guardian")
        .length,
      to_parents: rows.filter(
        (row) => row.recipient_role === "Parent / Guardian",
      ).length,
      to_students: rows.filter((row) => row.recipient_role === "Student")
        .length,
    },
  });
};

// ---- Academic groups, attendance and learning items ----
export async function groups() {
  return list(await get("/api/v1/academic/groups"));
}
const ATTENDANCE = {
  PRESENT: "Present",
  ABSENT: "Absent",
  LATE: "Late",
  EXCUSED: "Excused",
};
const attendanceUpper = (value) => String(value || "").toUpperCase();
// A "session" is one academic group on one day: id `${groupId}:${day}`.
const today = () => new Date().toISOString().slice(0, 10);
async function groupAttendance(gid) {
  return list(await get(`/api/v1/academic/groups/${gid}/attendance`));
}
export const attendance = {
  overview: async () => {
    const groupRows = await groups();
    const perGroup = await Promise.all(
      groupRows.map((g) => groupAttendance(g.id).catch(() => [])),
    );
    const sessions = [];
    const entries = [];
    groupRows.forEach((g, index) => {
      const days = new Set([today(), ...perGroup[index].map((row) => row.day)]);
      for (const day of [...days].sort().reverse())
        sessions.push({
          id: `${g.id}:${day}`,
          title: `${g.name} — ${day}`,
          session_title: `${g.name} — ${day}`,
          unit_name: g.name,
          starts_at: `${day}T00:00:00`,
        });
      for (const row of perGroup[index])
        entries.push({
          id: `${g.id}:${row.day}:${row.student_id}`,
          student_user_id: row.student_id,
          student_name: `Student #${row.student_id}`,
          session_title: `${g.name} — ${row.day}`,
          unit_name: g.name,
          status: attendanceUpper(row.status),
          note: "",
          marked_at: row.day,
        });
    });
    const count = (status) =>
      entries.filter((row) => row.status === status).length;
    const present = count("PRESENT") + count("LATE");
    return ok({
      sessions,
      entries,
      summary: {
        records: entries.length,
        present: count("PRESENT"),
        absent: count("ABSENT"),
        late: count("LATE"),
        excused: count("EXCUSED"),
        attendance_percentage: entries.length
          ? Math.round((present / entries.length) * 100)
          : 0,
      },
    });
  },
  roster: async (sessionId) => {
    const [gid, day] = String(sessionId).split(":");
    const [students, marks, groupRows] = await Promise.all([
      get(`/api/v1/academic/groups/${gid}/students`).then(list),
      get(`/api/v1/academic/groups/${gid}/attendance`, {
        params: { day },
      }).then(list),
      groups(),
    ]);
    const group = groupRows.find((row) => String(row.id) === gid);
    const status = Object.fromEntries(
      marks.map((row) => [row.student_id, attendanceUpper(row.status)]),
    );
    return ok({
      session: {
        id: sessionId,
        title: `${group?.name || "Group"} — ${day}`,
        unit_name: group?.name,
        starts_at: `${day}T00:00:00`,
      },
      students: students.map((row) => ({
        student_user_id: row.id,
        student_name: row.name,
        status: status[row.id] || "NOT MARKED",
        note: "",
      })),
    });
  },
  mark: (sessionId, form) => {
    const [gid, day] = String(sessionId).split(":");
    return api.post(`/api/v1/academic/groups/${gid}/attendance`, {
      student_id: Number(form.student_user_id ?? form.student_id),
      day,
      status: ATTENDANCE[attendanceUpper(form.status)] || "Present",
    });
  },
};

// Learning items: /academic/groups/{gid}/items with kind Homework | Assignments | Exams.
const WORK_KIND = {
  HOMEWORK: "Homework",
  ASSIGNMENT: "Assignments",
  EXAM: "Exams",
};
const WORK_TYPE = invert(WORK_KIND);
async function groupItems(g) {
  const kinds = Object.values(WORK_KIND);
  const rows = await Promise.all(
    kinds.map((kind) =>
      get(`/api/v1/academic/groups/${g.id}/items`, { params: { kind } })
        .then(list)
        .catch(() => []),
    ),
  );
  return rows.flatMap((items, index) =>
    items.map((item) => ({
      id: `${g.id}:${item.id}`,
      item_id: item.id,
      group_id: g.id,
      unit_id: g.id,
      unit_name: g.name,
      code: g.code,
      campus_id: g.campus_id,
      title: item.title,
      subject: item.subject,
      description: item.details,
      due_at: item.day,
      work_type: WORK_TYPE[kinds[index]],
      max_marks: 100,
      status: "PUBLISHED",
      submissions: 0,
      graded: 0,
      teacher_name: "",
      teacher_user_id: null,
    })),
  );
}
export const learning = {
  items: async () =>
    (await Promise.all((await groups()).map(groupItems))).flat(),
  overview: async () => {
    const [groupRows, everyone] = await Promise.all([
      groups(),
      people().catch(() => []),
    ]);
    const items = (await Promise.all(groupRows.map(groupItems))).flat();
    const count = (type) =>
      items.filter((row) => row.work_type === type).length;
    return ok({
      items,
      units: groupRows,
      teachers: everyone.filter(
        (row) => row.role === "Teacher" && row.is_active,
      ),
      summary: {
        learning_items: items.length,
        homework: count("HOMEWORK"),
        assignments: count("ASSIGNMENT"),
        exams: count("EXAM"),
        submissions: 0,
        graded: 0,
      },
    });
  },
  create: (form) =>
    api.post(
      `/api/v1/academic/groups/${Number(form.unit_id || form.group_id)}/items`,
      {
        kind: WORK_KIND[form.work_type] || "Homework",
        title: form.title,
        subject: form.subject || form.title,
        day: String(form.due_at || today()).slice(0, 10),
        details: form.description || "",
      },
    ),
  // Published academic items are immutable in the backend.
  update: () => unavailable("Editing published learning items"),
};

// ---- Reports and Institution Admin dashboard ----
const settled = (promise) =>
  promise.then(
    (value) => value,
    () => null,
  );
async function institutionFigures() {
  const [
    everyone,
    groupRows,
    finance,
    grievanceRows,
    visitorRows,
    assetRows,
    hostelRows,
  ] = await Promise.all([
    people(),
    settled(groups()),
    settled(get("/api/v1/finance/reports/summary")),
    settled(workflows("GRIEVANCE")),
    settled(workflows("VISITOR")),
    settled(workflows("ASSET")),
    settled(workflows("HOSTEL")),
  ]);
  const students = everyone.filter((row) => row.role === "Student");
  const teachers = everyone.filter((row) => row.role === "Teacher");
  const staff = everyone.filter((row) => !STAFF_EXCLUDED.has(row.role));
  const assetList = list(assetRows).map(assetRow);
  const rupees = (paise) => Number(paise || 0) / 100;
  return {
    students,
    teachers,
    staff,
    groupRows: list(groupRows),
    finance,
    summary: {
      students: students.length,
      active_students: tally(students).active,
      teachers: teachers.length,
      active_teachers: tally(teachers).active,
      staff: staff.length,
      academic_units: list(groupRows).length,
      fee_assigned: rupees(finance?.billed_paise),
      fee_collected: rupees(finance?.collected_paise),
      fee_collection: rupees(finance?.collected_paise),
      open_grievances: list(grievanceRows).filter(
        (row) => !["Resolved", "Completed", "Cancelled"].includes(row.status),
      ).length,
      visitors_inside: list(visitorRows).filter(
        (row) => row.status === "Active",
      ).length,
      assets_attention: assetList.filter(
        (row) =>
          !row.inventory &&
          !["GOOD", "NEW", "EXCELLENT"].includes(row.condition),
      ).length,
      low_stock: assetList.filter(
        (row) => row.inventory && row.quantity <= row.minimum_quantity,
      ).length,
      hostel_occupancy: list(hostelRows).filter(
        (row) => row.status === "Active",
      ).length,
    },
  };
}
admin.dashboard = async () =>
  ok({ summary: (await institutionFigures()).summary });
admin.reports = async () => {
  const figures = await institutionFigures();
  const s = figures.summary;
  return ok({
    summary: s,
    reports: [
      {
        key: "students",
        name: "Student register",
        category: "People",
        records: s.students,
        detail: `${s.active_students} active`,
      },
      {
        key: "staff",
        name: "Staff register",
        category: "People",
        records: s.staff,
        detail: `${s.teachers} teachers`,
      },
      {
        key: "groups",
        name: "Academic groups",
        category: "Academics",
        records: s.academic_units,
        detail: "Classes / course groups",
      },
      {
        key: "fees",
        name: "Fee collection",
        category: "Finance",
        records: figures.finance?.invoice_count ?? "—",
        detail: figures.finance
          ? `₹${s.fee_collected.toLocaleString("en-IN")} collected of ₹${s.fee_assigned.toLocaleString("en-IN")}`
          : "Finance summary unavailable",
      },
      {
        key: "grievances",
        name: "Open grievances",
        category: "Student support",
        records: s.open_grievances,
        detail: "Not yet resolved",
      },
      {
        key: "visitors",
        name: "Visitors inside",
        category: "Campus operations",
        records: s.visitors_inside,
        detail: "Checked in, not checked out",
      },
      {
        key: "assets",
        name: "Assets needing attention",
        category: "Campus operations",
        records: s.assets_attention,
        detail: `${s.low_stock} low-stock inventory items`,
      },
      {
        key: "hostel",
        name: "Hostel occupancy",
        category: "Residential",
        records: s.hostel_occupancy,
        detail: "Active allocations",
      },
    ],
  });
};

// ---- Timetable: weekly slots per academic group (/academic/groups/{gid}/slots) ----
const pad = (n) => String(n).padStart(2, "0");
function nextDate(weekday) {
  // weekday: 1 = Monday … 7 = Sunday (ISO)
  const date = new Date();
  const current = ((date.getDay() + 6) % 7) + 1;
  date.setDate(date.getDate() + ((weekday - current + 7) % 7));
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
const isoWeekday = (value) => ((new Date(value).getDay() + 6) % 7) + 1;
const clock = (value) =>
  String(value || "").slice(11, 16) || String(value || "").slice(0, 5);
async function subjects() {
  return list(await get("/api/v1/academic/subjects"));
}
async function slotPayload(form) {
  const subjectRows = await subjects();
  const wanted = String(form.subject || form.title || "").toLowerCase();
  const subject =
    subjectRows.find((row) =>
      [row.name, row.code].some(
        (value) => String(value).toLowerCase() === wanted,
      ),
    ) || subjectRows[0];
  if (!subject) {
    const error = new Error(
      "Create an academic subject before scheduling periods",
    );
    error.response = { status: 422, data: { detail: error.message } };
    throw error;
  }
  return {
    subject_id: Number(form.subject_id || subject.id),
    teacher_id: Number(form.teacher_user_id || form.teacher_id),
    day: isoWeekday(form.starts_at),
    start_time: clock(form.starts_at),
    end_time: clock(form.ends_at),
  };
}
export const timetable = {
  overview: async () => {
    const [groupRows, subjectRows, everyone] = await Promise.all([
      groups(),
      subjects().catch(() => []),
      people().catch(() => []),
    ]);
    const subjectName = Object.fromEntries(
      subjectRows.map((row) => [row.id, row.name]),
    );
    const names = Object.fromEntries(everyone.map((row) => [row.id, row.name]));
    const perGroup = await Promise.all(
      groupRows.map((g) =>
        get(`/api/v1/academic/groups/${g.id}/slots`)
          .then(list)
          .catch(() => []),
      ),
    );
    const sessions = groupRows.flatMap((g, index) =>
      perGroup[index].map((slot) => {
        const day = nextDate(slot.day);
        return {
          id: `${g.id}:${slot.id}`,
          title: subjectName[slot.subject_id] || `Subject #${slot.subject_id}`,
          unit_name: g.name,
          unit_type: "GROUP",
          code: g.code,
          campus_id: g.campus_id,
          teacher_id: slot.teacher_id,
          teacher_name: names[slot.teacher_id] || `Teacher #${slot.teacher_id}`,
          subject_id: slot.subject_id,
          starts_at: `${day}T${String(slot.start_time).slice(0, 5)}`,
          ends_at: `${day}T${String(slot.end_time).slice(0, 5)}`,
          room: "",
          status: "SCHEDULED",
        };
      }),
    );
    const teachers = everyone.filter(
      (row) => row.role === "Teacher" && row.is_active,
    );
    return ok({
      sessions,
      units: groupRows,
      teachers,
      summary: {
        total: sessions.length,
        upcoming: sessions.length,
        academic_units: groupRows.length,
        teachers: new Set(sessions.map((row) => row.teacher_id)).size,
        rooms: 0,
      },
    });
  },
  create: async (form) =>
    api.post(
      `/api/v1/academic/groups/${Number(form.unit_id)}/slots`,
      await slotPayload(form),
    ),
  update: async (id, form) => {
    const [gid, slotId] = String(id).split(":");
    if (/cancel/i.test(form.status || ""))
      return api.delete(`/api/v1/academic/groups/${gid}/slots/${slotId}`);
    return api.put(
      `/api/v1/academic/groups/${gid}/slots/${slotId}`,
      await slotPayload(form),
    );
  },
};

// ---- Exams & results: Exams items, grades and publication ----
const examId = (id) => String(id).split(":");
export const exams = {
  overview: async () => {
    const [groupRows, everyone] = await Promise.all([
      groups(),
      people().catch(() => []),
    ]);
    const examRows = (
      await Promise.all(
        groupRows.map(async (g) => {
          const items = await get(`/api/v1/academic/groups/${g.id}/items`, {
            params: { kind: "Exams" },
          })
            .then(list)
            .catch(() => []);
          return Promise.all(
            items.map(async (item) => {
              const marks = await get(
                `/api/v1/academic/groups/${g.id}/items/${item.id}/submissions`,
              )
                .then(list)
                .catch(() => []);
              const graded = marks.filter((row) => row.marks != null);
              const passed = graded.filter((row) => row.marks >= 40).length;
              return {
                id: `${g.id}:${item.id}`,
                title: item.title,
                unit_name: g.name,
                code: g.code,
                campus_id: g.campus_id,
                teacher_name: "",
                due_at: item.day,
                max_marks: 100,
                results: graded.length,
                passed,
                failed: graded.length - passed,
                average_percentage: graded.length
                  ? Math.round(
                      graded.reduce((sum, row) => sum + row.marks, 0) /
                        graded.length,
                    )
                  : null,
                published:
                  graded.length > 0 && graded.every((row) => row.published),
                status:
                  graded.length > 0 && graded.every((row) => row.published)
                    ? "PUBLISHED"
                    : "DRAFT",
              };
            }),
          );
        }),
      )
    ).flat();
    const graded = examRows.reduce((sum, row) => sum + row.results, 0);
    const passed = examRows.reduce((sum, row) => sum + row.passed, 0);
    return ok({
      exams: examRows,
      units: groupRows,
      teachers: everyone.filter(
        (row) => row.role === "Teacher" && row.is_active,
      ),
      summary: {
        exams: examRows.length,
        published: examRows.filter((row) => row.published).length,
        draft: examRows.filter((row) => !row.published).length,
        results: graded,
        pass_rate: graded ? Math.round((passed / graded) * 100) : 0,
      },
    });
  },
  create: (form) => learning.create({ ...form, work_type: "EXAM" }),
  register: async (id) => {
    const [gid, iid] = examId(id);
    const [students, marks, items] = await Promise.all([
      get(`/api/v1/academic/groups/${gid}/students`).then(list),
      get(`/api/v1/academic/groups/${gid}/items/${iid}/submissions`).then(list),
      get(`/api/v1/academic/groups/${gid}/items`, {
        params: { kind: "Exams" },
      }).then(list),
    ]);
    const item = items.find((row) => String(row.id) === iid) || {};
    const byStudent = Object.fromEntries(
      marks.map((row) => [row.student_id, row]),
    );
    return ok({
      exam: { id, title: item.title, max_marks: 100 },
      students: students.map((row) => {
        const mark = byStudent[row.id];
        return {
          student_id: row.id,
          student_name: row.name,
          marks: mark?.marks ?? null,
          remarks: mark?.feedback || "",
          percentage: mark?.marks ?? null,
          grade: "",
          result_status:
            mark?.marks == null
              ? "PENDING"
              : mark.marks >= 40
                ? "PASS"
                : "FAIL",
          published: Boolean(mark?.published),
        };
      }),
    });
  },
  saveMarks: (id, form) => {
    const [gid, iid] = examId(id);
    return api.put(`/api/v1/academic/groups/${gid}/items/${iid}/grade`, {
      student_id: Number(form.student_user_id ?? form.student_id),
      marks: Number(form.marks),
      feedback: form.remarks || form.feedback || "",
    });
  },
  publish: (id) => {
    const [gid, iid] = examId(id);
    return api.post(`/api/v1/academic/groups/${gid}/items/${iid}/publish`);
  },
};

// ---- Academic structure: academic groups (classes / course groups) ----
export const structure = {
  list: async () =>
    ok(
      (await groups()).map((row) => ({
        ...row,
        unit_type: "GROUP",
        parent_id: null,
        status: "Active",
      })),
    ),
  overview: async () => {
    const [groupRows, everyone] = await Promise.all([
      groups(),
      people().catch(() => []),
    ]);
    const rosters = await Promise.all(
      groupRows.map((g) =>
        get(`/api/v1/academic/groups/${g.id}/students`)
          .then(list)
          .catch(() => []),
      ),
    );
    const enrolled = new Set(rosters.flat().map((row) => row.id));
    const students = everyone.filter((row) => row.role === "Student");
    const teachers = everyone.filter((row) => row.role === "Teacher");
    const units = groupRows.map((g, index) => ({
      ...g,
      unit_type: "GROUP",
      parent_id: null,
      parent: "",
      status: "Active",
      students: rosters[index].length,
      teachers: 0,
      assignments: rosters[index].length,
    }));
    return ok({
      units,
      type_counts: { GROUP: units.length },
      summary: {
        units: units.length,
        programs: 0,
        courses: 0,
        sections: units.length,
        assigned_students: enrolled.size,
        unassigned_students: students.filter((row) => !enrolled.has(row.id))
          .length,
        assigned_teachers: 0,
        unassigned_teachers: teachers.length,
      },
    });
  },
  create: async (form) => {
    const user = await me();
    return api.post("/api/v1/academic/groups", {
      code: form.code,
      name: form.name,
      academic_year:
        form.academic_year ||
        user.institution?.academic_year ||
        String(new Date().getFullYear()),
      campus_id: Number(form.campus_id || user.campus_id),
    });
  },
  // Groups cannot be renamed or deleted through the backend.
  update: () => unavailable("Editing academic groups"),
  remove: () => unavailable("Deleting academic groups"),
  // Group membership is managed through allocations.
  assign: (form) =>
    api.post(
      `/api/v1/academic/groups/${Number(form.unit_id || form.group_id)}/allocations`,
      {
        user_id: Number(
          form.user_id || form.teacher_user_id || form.student_user_id,
        ),
      },
    ),
  unassign: () => unavailable("Removing academic group allocations"),
};

// ---- Finance: fee ledger on /api/v1/finance/invoices (amounts in paise; screens use rupees) ----
const rupee = (paise) => Math.round(Number(paise || 0)) / 100;
const paiseOf = (rupees) => Math.round(Number(rupees || 0) * 100);
const LEDGER_STATUS = { Paid: "PAID", Partial: "PARTIAL", Due: "DUE" };
async function studentIndex() {
  const sources = await Promise.all([
    get("/api/v1/finance/students")
      .then(list)
      .catch(() => []),
    people().catch(() => []),
    get("/api/v1/parents/children")
      .then(list)
      .catch(() => []),
  ]);
  return Object.fromEntries(sources.flat().map((row) => [row.id, row]));
}
const ledgerRow = (row, students = {}) => ({
  id: row.id,
  invoice_id: row.id,
  student_user_id: row.student_id,
  student_id: row.student_id,
  student_name: students[row.student_id]?.name || `Student #${row.student_id}`,
  student_email: students[row.student_id]?.email || "",
  title: row.title,
  fee_title: row.title,
  fee_code: `INV-${row.id}`,
  amount_due: rupee(row.amount_paise),
  amount_paid: rupee(row.paid_paise),
  adjusted: rupee(row.adjusted_paise),
  late_fee: rupee(row.late_fee_paise),
  balance: rupee(row.outstanding_paise),
  due_at: row.due_date,
  status: LEDGER_STATUS[row.status] || String(row.status || "").toUpperCase(),
  receipt_id: row.receipt_id,
  reference: row.reference,
  installments: row.installments,
});
async function invoices() {
  return list(
    await get("/api/v1/finance/invoices", { params: { limit: 100 } }),
  );
}
const paymentRow = (row, ledger = {}) => ({
  id: row.id,
  ledger_id: row.invoice_id,
  invoice_id: row.invoice_id,
  amount: rupee(row.amount_paise),
  reference: row.reference,
  method: row.method,
  status: row.status,
  receipt_no: `RCPT-${row.id}`,
  paid_at: null,
  student_id: ledger[row.invoice_id]?.student_user_id,
  student_user_id: ledger[row.invoice_id]?.student_user_id,
  student_name: ledger[row.invoice_id]?.student_name || "",
  student_email: ledger[row.invoice_id]?.student_email || "",
  fee_code: ledger[row.invoice_id]?.fee_code || "",
  fee_title: ledger[row.invoice_id]?.title || "",
});
async function ledgerIndex() {
  const [rows, students] = await Promise.all([invoices(), studentIndex()]);
  const ledger = rows.map((row) => ledgerRow(row, students));
  return {
    ledger,
    byId: Object.fromEntries(ledger.map((row) => [row.id, row])),
  };
}
export const finance = {
  ledger: async () => ok((await ledgerIndex()).ledger),
  childFees: async (childId) =>
    ok(
      (await ledgerIndex()).ledger.filter(
        (row) => String(row.student_user_id) === String(childId),
      ),
    ),
  balance: async (id) => {
    const row = await get(`/api/v1/finance/invoices/${id}/balance`);
    return ok({
      ...row,
      amount_due: rupee(row.amount_paise),
      amount_paid: rupee(row.paid_paise),
      balance: rupee(row.outstanding_paise),
    });
  },
  // Staff see every payment; students and parents see the invoice's recorded receipt.
  receipts: async (id) => {
    try {
      const { byId } = await ledgerIndex();
      const rows = list(await get("/api/v1/finance/payments"));
      return ok(
        rows
          .filter((row) => String(row.invoice_id) === String(id))
          .map((row) => paymentRow(row, byId)),
      );
    } catch (error) {
      if (error?.response?.status !== 403) throw error;
      const row = (await ledgerIndex()).byId[id];
      return ok(
        row?.receipt_id
          ? [
              {
                id: row.receipt_id,
                receipt_no: `RCPT-${row.receipt_id}`,
                amount: row.amount_paid,
                reference: row.reference,
                paid_at: null,
              },
            ]
          : [],
      );
    }
  },
  payments: async () => {
    const [{ byId }, rows] = await Promise.all([
      ledgerIndex(),
      get("/api/v1/finance/payments").then(list),
    ]);
    return ok(rows.map((row) => paymentRow(row, byId)));
  },
  create: (form) =>
    api.post("/api/v1/finance/invoices", {
      student_id: Number(form.student_user_id),
      title: form.fee_code ? `${form.title} (${form.fee_code})` : form.title,
      amount_paise: paiseOf(form.amount_due),
      due_date: String(form.due_at || new Date().toISOString()).slice(0, 10),
    }),
  pay: (id, form) =>
    api.post(`/api/v1/finance/invoices/${id}/payments`, {
      amount_paise: paiseOf(form.amount),
      reference: String(form.reference || "").trim(),
      method: form.method || "Cash",
    }),
  // Invoices are immutable once issued; corrections go through concessions.
  update: () => unavailable("Editing issued invoices"),
  cancel: () => unavailable("Cancelling issued invoices"),
  summary: async () => {
    const [report, rows] = await Promise.all([
      get("/api/v1/finance/reports/summary"),
      invoices(),
    ]);
    const status = (value) => rows.filter((row) => row.status === value).length;
    return ok({
      assigned: rupee(report.billed_paise),
      collected: rupee(report.collected_paise),
      outstanding: rupee(Math.max(0, report.net_outstanding_paise)),
      adjusted: rupee(report.adjusted_paise),
      refunded: rupee(report.refunded_paise),
      invoice_count: report.invoice_count,
      paid_count: status("Paid"),
      partial_count: status("Partial"),
      due_count: status("Due"),
    });
  },
  report: async () => {
    const rows = (await finance.payments()).data;
    return ok({
      payments: rows,
      payment_count: rows.length,
      total_collected: rows.reduce((sum, row) => sum + row.amount, 0),
    });
  },
  concessions: async () => {
    const { ledger } = await ledgerIndex();
    // Approved concessions are reflected in each invoice's adjusted amount.
    return ok(
      ledger
        .filter((row) => row.adjusted > 0)
        .map((row) => ({
          id: row.id,
          ledger_id: row.id,
          student_user_id: row.student_user_id,
          student_name: row.student_name,
          fee_code: row.fee_code,
          fee_title: row.title,
          amount: row.adjusted,
          reason: "",
          status: "APPROVED",
          created_at: null,
        })),
    );
  },
  addConcession: (form) =>
    api.post(`/api/v1/finance/invoices/${Number(form.ledger_id)}/adjustments`, {
      kind: form.kind || "Concession",
      amount_paise: paiseOf(form.amount),
      reason: form.reason,
    }),
  reconciliations: async () =>
    ok(
      list(await get("/api/v1/finance/reconcile")).map((row) => ({
        id: row.id,
        reference: row.statement_reference,
        reconciliation_date: null,
        bank_amount: null,
        expected_amount: null,
        difference: null,
        notes: `${row.matched_count} matched, ${row.unmatched_count} unmatched${row.details ? ` — ${row.details}` : ""}`,
        status: row.unmatched_count ? "MISMATCH" : "MATCHED",
      })),
    ),
  // The backend reconciles by matching payment references against a statement.
  reconcile: (form) =>
    api.post("/api/v1/finance/reconcile", {
      statement_reference: String(
        form.reference || form.statement_reference || "",
      ).trim(),
      payment_references: String(form.payment_references || form.notes || "")
        .split(/[\s,]+/)
        .map((value) => value.trim())
        .filter(Boolean),
    }),
};

// ---- Institution transport: vehicles carry their route; allocations are write-only ----
export const transportAdmin = {
  overview: async () => {
    const [vehicles, everyone] = await Promise.all([get("/api/v1/transport/vehicles").then(list), people().catch(() => [])]);
    const stops = await Promise.all(vehicles.map((v) => get(`/api/v1/transport/vehicles/${v.id}/stops`).then(list).catch(() => [])));
    const routes = vehicles.map((v) => ({ id: v.id, name: v.route, code: v.registration, campus_id: v.campus_id, status: "Active" }));
    return ok({
      routes,
      vehicles: vehicles.map((v) => ({ id: v.id, vehicle_number: v.registration, label: v.driver, route_id: v.id, campus_id: v.campus_id, capacity: v.capacity, status: "Active" })),
      stops: vehicles.flatMap((v, index) => stops[index].map((stop) => ({ id: stop.id, route_id: v.id, name: stop.name, stop_order: stop.sequence }))),
      allocations: [],
      students: everyone.filter((row) => row.role === "Student" && row.is_active),
      campuses: [...new Set(everyone.map((row) => row.campus_id).filter(Boolean))].map((id) => ({ id, campus_code: id, name: `Campus ${id}` })),
      summary: { routes: routes.length, active_routes: routes.length, vehicles: vehicles.length, active_vehicles: vehicles.length, allocations: "—", active_allocations: "—" },
    });
  },
  create: (kind, payload) => {
    if (kind !== "vehicles") return unavailable("Routes without a vehicle (register the vehicle with its route)");
    return api.post("/api/v1/transport/vehicles", {
      registration: payload.vehicle_number,
      driver: payload.label || "Unassigned",
      capacity: Number(payload.capacity) || 40,
      route: payload.route_name || payload.label || payload.vehicle_number,
    });
  },
  // Stops require GPS coordinates (POST /transport/vehicles/{id}/stops); this form collects none.
  addStop: () => unavailable("Adding stops without GPS coordinates"),
  allocate: (form) =>
    api.put("/api/v1/transport/allocation", {
      student_id: Number(form.student_user_id),
      vehicle_id: Number(form.vehicle_id || form.route_id),
    }),
  updateAllocation: (id, form) => transportAdmin.allocate(form),
  updateRoute: () => unavailable("Editing transport routes"),
  updateVehicle: () => unavailable("Editing transport vehicles"),
};

// ---- Accounts, admissions and guardian links (/api/v1/admin/*) ----
async function guardianLinks() {
  return list(await get("/api/v1/admin/guardian-links"));
}
async function rosterIndex() {
  const groupRows = await groups().catch(() => []);
  const rosters = await Promise.all(groupRows.map((g) => get(`/api/v1/academic/groups/${g.id}/students`).then(list).catch(() => [])));
  const byStudent = {};
  groupRows.forEach((g, index) => {
    for (const student of rosters[index]) (byStudent[student.id] ||= []).push({ id: `${g.id}:${student.id}`, unit_id: g.id, unit_name: g.name, assignment_type: "SECTION" });
  });
  return { groupRows, byStudent };
}
async function admissionsData() {
  const [everyone, links, { groupRows, byStudent }] = await Promise.all([people(), guardianLinks().catch(() => []), rosterIndex()]);
  const guarded = new Set(links.map((row) => row.student_id));
  const students = everyone
    .filter((row) => row.role === "Student" && !row.membership)
    .map((row) => ({ ...row, status: row.is_active ? "ACTIVE" : "WITHDRAWN", has_guardian: guarded.has(row.id), assignments: byStudent[row.id] || [] }));
  return { everyone, links, groupRows, students };
}
const accountRole = (role) => role || "Student";
export const accounts = {
  create: (form) =>
    api.post("/api/v1/admin/accounts", {
      name: form.name,
      email: form.email,
      password: form.password,
      role: accountRole(form.role),
      campus_id: Number(form.campus_id),
    }),
  update: async (id, form) => {
    if ("is_active" in form && Object.keys(form).length === 1) return api.patch(`/api/v1/admin/accounts/${id}/status`, { is_active: Boolean(form.is_active) });
    if (form.campus_id) await api.put(`/api/v1/admin/accounts/${id}/campus`, { campus_id: Number(form.campus_id) });
    if ("is_active" in form) await api.patch(`/api/v1/admin/accounts/${id}/status`, { is_active: Boolean(form.is_active) });
    // Names, emails and roles of existing accounts cannot be changed through the backend.
    return ok({ id });
  },
};
export const guardians = {
  list: async () => {
    const [links, everyone] = await Promise.all([guardianLinks(), people()]);
    const names = Object.fromEntries(everyone.map((row) => [row.id, row]));
    return ok(links.map((row) => ({
      id: `${row.parent_id}:${row.student_id}`,
      parent_user_id: row.parent_id,
      student_user_id: row.student_id,
      parent_name: names[row.parent_id]?.name || `Account #${row.parent_id}`,
      parent_email: names[row.parent_id]?.email || "",
      student_name: names[row.student_id]?.name || `Student #${row.student_id}`,
      student_email: names[row.student_id]?.email || "",
      relationship: row.relationship,
    })));
  },
  link: (form) =>
    api.post("/api/v1/admin/guardian-links", {
      parent_id: Number(form.parent_user_id),
      student_id: Number(form.student_user_id),
      relationship: form.relationship || "Guardian",
    }),
  unlink: (id) => {
    const [parent, student] = String(id).split(":");
    return api.delete(`/api/v1/admin/guardian-links/${parent}/${student}`);
  },
  // Replace a student's guardian: unlink current guardians, then link the chosen one.
  setForStudent: async (studentId, form) => {
    for (const row of (await guardianLinks()).filter((link) => String(link.student_id) === String(studentId)))
      await api.delete(`/api/v1/admin/guardian-links/${row.parent_id}/${row.student_id}`);
    return guardians.link({ ...form, student_user_id: studentId });
  },
  removeForStudent: async (studentId) => {
    for (const row of (await guardianLinks()).filter((link) => String(link.student_id) === String(studentId)))
      await api.delete(`/api/v1/admin/guardian-links/${row.parent_id}/${row.student_id}`);
    return ok({ ok: true });
  },
};
export const admissions = {
  students: async () => ok((await admissionsData()).students),
  summary: async () => {
    const { students } = await admissionsData();
    return ok({
      total: students.length,
      active: students.filter((row) => row.is_active).length,
      withdrawn: students.filter((row) => !row.is_active).length,
      without_guardian: students.filter((row) => !row.has_guardian).length,
      without_section: students.filter((row) => !row.assignments.length).length,
    });
  },
  profile: async (id) => {
    const { students, links, everyone } = await admissionsData();
    const student = students.find((row) => String(row.id) === String(id));
    if (!student) return unavailable("This student profile");
    const names = Object.fromEntries(everyone.map((row) => [row.id, row]));
    return ok({
      ...student,
      academics: student.assignments,
      guardians: links.filter((row) => row.student_id === student.id).map((row) => ({ id: row.parent_id, name: names[row.parent_id]?.name || `Account #${row.parent_id}`, email: names[row.parent_id]?.email || "", relationship: row.relationship, is_active: names[row.parent_id]?.is_active ?? true })),
      history_count: 0,
    });
  },
  // History comes from the institution audit log (latest 200 events, admin/auditor only).
  history: async (id) => {
    const rows = list(await get("/api/v1/audit").catch(() => []));
    return ok(rows
      .filter((row) => String(row.resource || "").includes(`:${id}`) || String(row.details || "").includes(String(id)))
      .map((row) => ({ id: row.id, event_type: row.action, actor: row.actor, created_at: row.created_at, from_unit: "", to_unit: "", details: row.details, data: {} })));
  },
  enroll: async (form) => {
    const created = await accounts.create({ ...form, role: "Student" });
    const studentId = created.data.id;
    if (form.section_unit_id) await structure.assign({ unit_id: form.section_unit_id, user_id: studentId });
    for (const unit of form.course_unit_ids || []) if (String(unit) !== String(form.section_unit_id)) await structure.assign({ unit_id: unit, user_id: studentId });
    if (form.parent_user_id) await guardians.link({ parent_user_id: form.parent_user_id, student_user_id: studentId, relationship: form.relationship });
    return created;
  },
  update: async (id, form) => {
    if (form.section_unit_id) return structure.assign({ unit_id: form.section_unit_id, user_id: id });
    if (form.status) return api.patch(`/api/v1/admin/accounts/${id}/status`, { is_active: !/withdraw|inactive|suspend/i.test(form.status) });
    return ok({ id });
  },
  setAcademics: async (id, form) => {
    const units = [form.section_unit_id, ...(form.course_unit_ids || [])].filter(Boolean);
    const { byStudent } = await rosterIndex();
    const current = new Set((byStudent[id] || []).map((row) => String(row.unit_id)));
    for (const unit of units) if (!current.has(String(unit))) await structure.assign({ unit_id: unit, user_id: id });
    return ok({ id });
  },
};

// ---- Academic work (homework / assignments / exams) across the caller's groups ----
const SUBMISSION_STATUS = (row) => (!row ? "PENDING" : row.marks != null && (row.published ?? true) ? "GRADED" : "SUBMITTED");
export const work = {
  list: async (config = {}) => {
    const type = config?.params?.work_type;
    const user = await me().catch(() => ({}));
    let items = await learning.items();
    if (type) items = items.filter((row) => row.work_type === type);
    if (user.role === "Student") {
      items = await Promise.all(items.map(async (row) => {
        const mine = (await get(`/api/v1/academic/groups/${row.group_id}/items/${row.item_id}/submissions`).then(list).catch(() => []))[0];
        return {
          ...row,
          submission: mine ? { status: SUBMISSION_STATUS(mine), marks: mine.marks, feedback: mine.feedback, grade: "", submitted_at: null, submission_text: mine.answer } : null,
        };
      }));
    }
    return ok(items);
  },
  create: (form) => learning.create(form),
  update: () => unavailable("Editing published academic work"),
  submit: (id, form) => {
    const [gid, iid] = String(id).split(":");
    return api.post(`/api/v1/academic/groups/${gid}/items/${iid}/submission`, { answer: form.submission_text || form.answer || "" });
  },
  grade: (id, form) => {
    const [gid, iid] = String(id).split(":");
    return api.put(`/api/v1/academic/groups/${gid}/items/${iid}/grade`, { student_id: Number(form.student_user_id ?? form.student_id), marks: Number(form.marks), feedback: form.feedback || "" });
  },
  submissions: async (id) => {
    const [gid, iid] = String(id).split(":");
    const [rows, students] = await Promise.all([get(`/api/v1/academic/groups/${gid}/items/${iid}/submissions`).then(list), get(`/api/v1/academic/groups/${gid}/students`).then(list)]);
    const names = Object.fromEntries(students.map((row) => [row.id, row.name]));
    return ok(rows.map((row) => ({ ...row, student_user_id: row.student_id, student_name: names[row.student_id] || `Student #${row.student_id}`, submission_text: row.answer, status: SUBMISSION_STATUS(row) })));
  },
};

// The caller's academic groups, shaped as assignments.
export const myAcademics = async () =>
  ok((await groups()).map((g) => ({ assignment_id: g.id, id: g.id, unit_id: g.id, unit_name: g.name, name: g.name, code: g.code, unit_type: "GROUP", assignment_type: "MEMBER", campus_id: g.campus_id, academic_year: g.academic_year })));

// Group allocations (students are listable via rosters; teacher allocations are not).
export const allocations = {
  list: async () => {
    const [{ groupRows, byStudent }, everyone] = await Promise.all([rosterIndex(), people().catch(() => [])]);
    const names = Object.fromEntries(everyone.map((row) => [row.id, row]));
    const units = Object.fromEntries(groupRows.map((row) => [row.id, row]));
    return ok(Object.entries(byStudent).flatMap(([studentId, rows]) =>
      rows.map((row) => ({ id: row.id, user_id: Number(studentId), user_name: names[studentId]?.name || `Student #${studentId}`, user_role: "Student", unit_id: row.unit_id, unit_name: row.unit_name, unit_type: units[row.unit_id] ? "GROUP" : "", assignment_type: "SECTION", status: "Active" })),
    ));
  },
  create: (form) => structure.assign(form),
  remove: () => unavailable("Removing academic group allocations"),
};

// ---- Class sessions: weekly timetable slots of the caller's groups ----
export const sessions = {
  list: async () => {
    const groupRows = await groups();
    const [subjectRows, everyone] = await Promise.all([subjects().catch(() => []), recipients().catch(() => [])]);
    const subjectName = Object.fromEntries(subjectRows.map((row) => [row.id, row.name]));
    const names = Object.fromEntries(everyone.map((row) => [row.id, row.name]));
    const perGroup = await Promise.all(groupRows.map((g) => get(`/api/v1/academic/groups/${g.id}/slots`).then(list).catch(() => [])));
    return ok(groupRows.flatMap((g, index) =>
      perGroup[index].map((slot) => {
        const day = nextDate(slot.day);
        return {
          id: `${g.id}:${slot.id}`,
          session_id: `${g.id}:${slot.id}`,
          assignment_id: g.id,
          unit_id: g.id,
          unit_name: g.name,
          unit_code: g.code,
          title: subjectName[slot.subject_id] || `Subject #${slot.subject_id}`,
          teacher: names[slot.teacher_id] || "",
          starts_at: `${day}T${String(slot.start_time).slice(0, 5)}`,
          ends_at: `${day}T${String(slot.end_time).slice(0, 5)}`,
          room: "",
          status: "SCHEDULED",
        };
      }),
    ).sort((a, b) => a.starts_at.localeCompare(b.starts_at)));
  },
  create: async (form) => {
    const user = await me();
    return timetable.create({ ...form, teacher_user_id: form.teacher_user_id || user.id });
  },
  update: async (id, form) => {
    const user = await me();
    return timetable.update(id, { ...form, teacher_user_id: form.teacher_user_id || user.id });
  },
  // Attendance is recorded per group per day; a session marks today's register.
  attendance: async (id) => {
    const [gid] = String(id).split(":");
    return ok((await attendance.roster(`${gid}:${today()}`)).data.students);
  },
  mark: (id, form) => {
    const [gid] = String(id).split(":");
    return attendance.mark(`${gid}:${today()}`, form);
  },
};

// The signed-in student's attendance across their groups.
export async function myAttendance() {
  const groupRows = await groups();
  const perGroup = await Promise.all(groupRows.map((g) => groupAttendance(g.id).catch(() => [])));
  const entries = groupRows.flatMap((g, index) => perGroup[index].map((row) => ({ session_id: `${g.id}:${row.day}`, title: g.name, unit_name: g.name, unit_code: g.code, starts_at: `${row.day}T00:00:00`, status: attendanceUpper(row.status) })));
  const count = (status) => entries.filter((row) => row.status === status).length;
  const attended = count("PRESENT") + count("LATE");
  return ok({ total: entries.length, attended, present: count("PRESENT"), absent: count("ABSENT"), late: count("LATE"), excused: count("EXCUSED"), percentage: entries.length ? Math.round((attended / entries.length) * 100) : null, entries });
}

// The signed-in teacher's groups and students.
export async function teacherRoster() {
  const groupRows = await groups();
  const rosters = await Promise.all(groupRows.map((g) => get(`/api/v1/academic/groups/${g.id}/students`).then(list).catch(() => [])));
  const classes = groupRows.map((g, index) => ({ assignment_id: g.id, unit_id: g.id, unit_name: g.name, name: g.name, code: g.code, unit_type: "GROUP", assignment_type: "TEACHER", student_count: rosters[index].length }));
  const seen = new Map();
  groupRows.forEach((g, index) => rosters[index].forEach((row) => { if (!seen.has(row.id)) seen.set(row.id, { student_user_id: row.id, student_name: row.name, unit_name: g.name, assignment_id: g.id }); }));
  return ok({ classes, students: [...seen.values()] });
}

exams.results = async (id) => {
  const register = (await exams.register(id)).data;
  return ok({ ...register, complete: register.students.length > 0 && register.students.every((row) => row.marks != null) });
};

// ---- Teacher notes (TEACHER_NOTE workflow) ----
export const teacherNotes = {
  list: async () => {
    const [rows, roster] = await Promise.all([workflows("TEACHER_NOTE"), teacherRoster().then((r) => r.data).catch(() => ({ classes: [], students: [] }))]);
    const students = Object.fromEntries(roster.students.map((row) => [row.student_user_id, row.student_name]));
    const units = Object.fromEntries(roster.classes.map((row) => [row.unit_id, row]));
    return ok(rows.map((row) => ({
      id: row.id,
      student_user_id: row.subject_user_id,
      student_name: students[row.subject_user_id] || `Student #${row.subject_user_id}`,
      unit_id: row.group_id,
      unit_name: units[row.group_id]?.unit_name || "",
      code: units[row.group_id]?.code || "",
      subject: row.title,
      note: row.details,
      visibility: row.data.visibility || "PRIVATE",
      created_at: row.created_at,
    })));
  },
  create: (form) =>
    createWorkflow("TEACHER_NOTE", {
      title: form.subject || "Note",
      details: form.note || "",
      subject_user_id: Number(form.student_user_id),
      group_id: form.unit_id ? Number(form.unit_id) : null,
      status: "Active",
      data: { visibility: form.visibility || "PRIVATE" },
    }),
  update: async (id, form) => {
    const row = await workflow("TEACHER_NOTE", id);
    return updateWorkflow("TEACHER_NOTE", id, { title: form.subject ?? row.title, details: form.note ?? row.details, data: { ...row.data, visibility: form.visibility || row.data.visibility || "PRIVATE" } });
  },
};

// ---- Results, grading bands and transcripts ----
async function bands() {
  return list(await get("/api/v1/academic/grading-bands"));
}
const bandFor = (percent, rows) => rows.find((row) => percent >= row.minimum_percent);
export const gradeRules = {
  list: async () => {
    const rows = await bands();
    return ok(rows.map((row, index) => ({
      id: row.id,
      grade: row.label,
      min_percentage: row.minimum_percent,
      max_percentage: index === 0 ? 100 : rows[index - 1].minimum_percent,
      grade_point: null,
      result_status: row.minimum_percent >= 40 ? "PASS" : "FAIL",
    })));
  },
  create: (form) => api.post("/api/v1/academic/grading-bands", { label: form.grade, minimum_percent: Number(form.min_percentage) }),
  remove: (id) => api.delete(`/api/v1/academic/grading-bands/${id}`),
};
export async function myResults() {
  const [groupRows, bandRows] = await Promise.all([groups(), bands().catch(() => [])]);
  const perGroup = await Promise.all(groupRows.map((g) => get(`/api/v1/academic/groups/${g.id}/results`).then(list).catch(() => [])));
  const results = groupRows.flatMap((g, index) =>
    perGroup[index].map((row) => {
      const percentage = Number(row.marks);
      const band = bandFor(percentage, bandRows);
      return { exam: row.title, course: `${row.subject} — ${g.name}`, marks: row.marks, max_marks: 100, percentage, grade: band?.label || "", grade_point: null, result_status: percentage >= 40 ? "PASS" : "FAIL", feedback: row.feedback, kind: row.kind, day: row.day };
    }),
  );
  const average = results.length ? Math.round(results.reduce((sum, row) => sum + row.percentage, 0) / results.length) : null;
  return ok({ results, gpa: null, average_grade_point: null, average_percentage: average });
}

// ---- Accommodation (HOSTEL allocations visible to the student or their parent) ----
export async function accommodation(parent = false) {
  const rows = await workflows("HOSTEL");
  const shape = (row) => ({
    allocation_id: row.id,
    hostel_name: row.data.building,
    room_number: row.data.room,
    bed_number: row.data.bed,
    warden_name: "",
    warden_phone: "",
    check_in_at: row.created_at,
    check_out_at: ["Completed", "Cancelled"].includes(row.status) ? row.updated_at : null,
    status: ["Completed", "Cancelled"].includes(row.status) ? "CHECKED_OUT" : "ACTIVE",
  });
  const forStudent = (studentId) => {
    const mine = rows.filter((row) => row.subject_user_id === studentId).map(shape);
    return { current: mine.find((row) => row.status === "ACTIVE") || null, history: mine };
  };
  if (!parent) return ok(forStudent((await me()).id));
  const children = list(await get("/api/v1/parents/children"));
  return ok({ children: children.map((child) => ({ ...child, ...forStudent(child.id) })) });
}

// ---- HR ----
const CANDIDATE_STAGE = { APPLIED: "Applied", INTERVIEW: "Interview", OFFERED: "Offered", HIRED: "Hired", REJECTED: "Rejected" };
async function staffNames() {
  return Object.fromEntries(list(await get("/api/v1/hr/staff-accounts").catch(() => [])).map((row) => [row.id, row]));
}
export const hr = {
  leave: async () => {
    const [rows, names] = await Promise.all([get("/api/v1/operations/leave").then(list), staffNames()]);
    return ok(rows.map((row) => ({ id: row.id, teacher_name: names[row.user_id]?.name || `Staff #${row.user_id}`, leave_type: "Leave", start_date: row.start_day, end_date: row.end_day, reason: row.reason, status: String(row.status).toUpperCase(), reviewer_note: "" })));
  },
  reviewLeave: (id, form) => api.put(`/api/v1/operations/leave/${id}`, { status: /approve/i.test(form.status) ? "Approved" : "Rejected" }),
  staff: async () => {
    const [employees, names] = await Promise.all([get("/api/v1/hr/employees").then(list), staffNames()]);
    return ok(employees.map((row) => ({ id: row.id, user_id: row.user_id, name: names[row.user_id]?.name || row.code, role: names[row.user_id]?.role || "", is_active: row.active })));
  },
  performance: async () => {
    const [rows, staff] = await Promise.all([get("/api/v1/hr/evaluations").then(list), hr.staff()]);
    const byEmployee = Object.fromEntries(staff.data.map((row) => [row.id, row]));
    return ok(rows.map((row) => ({ id: row.id, staff_name: byEmployee[row.employee_id]?.name || `Employee #${row.employee_id}`, role: byEmployee[row.employee_id]?.role || "", review_period: row.period, rating: Math.max(1, Math.round(row.score / 20)), status: "COMPLETED", goals: row.feedback })));
  },
  review: (form) =>
    api.post("/api/v1/hr/evaluations", {
      employee_id: Number(form.staff_user_id),
      period: form.review_period,
      score: Math.min(100, Math.max(0, Number(form.rating) * 20)),
      feedback: [form.strengths && `Strengths: ${form.strengths}`, form.improvement_areas && `Improve: ${form.improvement_areas}`, form.goals && `Goals: ${form.goals}`].filter(Boolean).join("\n") || "Review recorded",
    }),
  candidates: async () =>
    ok(list(await get("/api/v1/hr/candidates")).map((row) => ({ id: row.id, name: row.name, email: row.email, phone: "", position: row.position, source: "", notes: "", stage: String(row.status).toUpperCase() }))),
  addCandidate: (form) => api.post("/api/v1/hr/candidates", { name: form.name, email: form.email, position: form.position }),
  moveCandidate: (id, form) => {
    const status = CANDIDATE_STAGE[form.stage];
    if (!status || status === "Applied") return unavailable(`Moving candidates to ${form.stage}`);
    return api.put(`/api/v1/hr/candidates/${id}`, { status });
  },
};

// ---- Institution setup (PUT /api/v1/institutions/current) ----
const KIND = { SCHOOL: "School", COLLEGE: "College", UNIVERSITY: "University" };
export async function saveInstitution(form) {
  const response = await api.put("/api/v1/institutions/current", {
    name: form.name,
    kind: KIND[String(form.institution_type || form.kind || "").toUpperCase()] || form.kind,
    academic_year: form.academic_year || "",
    address: form.address || "",
  });
  return response;
}

// ---- Leave ----
const leaveRow = (row, names = {}) => ({
  id: row.id,
  student_user_id: row.student_id,
  student_name: row.student_id ? names[row.student_id]?.name || `Student #${row.student_id}` : "",
  leave_type: "Leave",
  start_date: row.start_day,
  end_date: row.end_day,
  reason: row.reason,
  status: String(row.status || "").toUpperCase(),
  reviewer_note: "",
});
export const leave = {
  // Parent-requested student leave (/academic/student-leave).
  students: async () => {
    const [rows, children] = await Promise.all([get("/api/v1/academic/student-leave").then(list), get("/api/v1/parents/children").then(list).catch(() => [])]);
    const names = Object.fromEntries(children.map((row) => [row.id, row]));
    return ok(rows.map((row) => leaveRow(row, names)));
  },
  requestForChild: (form) =>
    api.post("/api/v1/academic/student-leave", {
      student_id: Number(form.student_user_id),
      start_day: form.start_date,
      end_day: form.end_date,
      reason: [form.leave_type, form.reason].filter(Boolean).join(": "),
    }),
  // Students cannot raise their own leave; their guardian does.
  requestOwn: () => unavailable("Student-raised leave requests (a linked parent or guardian submits leave)"),
  // Staff leave (/operations/leave).
  staff: async () => ok(list(await get("/api/v1/operations/leave")).map((row) => leaveRow({ ...row, student_id: null }))),
  requestStaff: (form) =>
    api.post("/api/v1/operations/leave", {
      start_day: form.start_date,
      end_day: form.end_date,
      reason: [form.leave_type, form.reason].filter(Boolean).join(": "),
    }),
};

// ---- Parent views ----
export async function parentDashboard() {
  const [children, ledger, groupRows] = await Promise.all([
    get("/api/v1/parents/children").then(list),
    finance.ledger().then((r) => r.data).catch(() => []),
    groups().catch(() => []),
  ]);
  const marks = (await Promise.all(groupRows.map((g) => groupAttendance(g.id).catch(() => [])))).flat();
  const rows = children.map((child) => {
    const mine = marks.filter((row) => row.student_id === child.id);
    const attended = mine.filter((row) => ["Present", "Late"].includes(row.status)).length;
    const balance = ledger.filter((row) => row.student_user_id === child.id).reduce((sum, row) => sum + row.balance, 0);
    return { ...child, attendance_percentage: mine.length ? Math.round((attended / mine.length) * 100) : null, fee_balance: balance };
  });
  return ok({ children: rows, linked_children: rows.length, total_fee_balance: rows.reduce((sum, row) => sum + row.fee_balance, 0) });
}

// Recipient entries for messaging screens: one per (recipient, linked student) pair.
async function messagingRecipients() {
  const [allowed, user] = await Promise.all([recipients(), me()]);
  if (user.role === "Parent / Guardian") {
    const children = list(await get("/api/v1/parents/children").catch(() => []));
    return allowed.flatMap((teacher) =>
      (children.length ? children : [null]).map((child) => ({ user_id: teacher.id, name: teacher.name, role: teacher.role, student_user_id: child?.id ?? null, student_name: child?.name || "" })),
    );
  }
  return allowed.map((row) => ({ user_id: row.id, name: row.name, role: row.role, student_user_id: row.role === "Student" ? row.id : null, student_name: row.role === "Student" ? row.name : "" }));
}
export const conversations = {
  recipients: async () => ok(await messagingRecipients()),
  list: async () => ok((await messages.list()).rows),
  send: (form) => messages.send(form),
};

// ---- Student self-service ----
export const student = {
  profile: async () => {
    const [user, profile, groupRows] = await Promise.all([me(), get("/api/v1/profile/me").catch(() => ({})), groups().catch(() => [])]);
    return ok({
      ...profile,
      id: user.id,
      name: user.name,
      email: user.email,
      campus_id: user.campus_id,
      campus_name: `Campus ${user.campus_id}`,
      status: "ACTIVE",
      academics: groupRows.map((g) => ({ unit_id: g.id, unit_name: g.name, unit_code: g.code, unit_type: "GROUP", assignment_type: "MEMBER", status: "Active" })),
      guardians: [],
    });
  },
  transport: async () => {
    const vehicles = list(await get("/api/v1/transport/vehicles").catch(() => []));
    const vehicle = vehicles[0];
    if (!vehicle) return ok({ allocated: false });
    const stops = list(await get(`/api/v1/transport/vehicles/${vehicle.id}/stops`).catch(() => []));
    return ok({
      allocated: true,
      status: "ACTIVE",
      route: { name: vehicle.route, code: vehicle.registration },
      vehicle: { vehicle_number: vehicle.registration, label: vehicle.driver },
      stop: stops[0] ? { name: stops[0].name } : null,
      pickup_time: "",
      drop_time: "",
    });
  },
  library: async () =>
    ok((await library.mine()).data.loans.map((row) => ({ loan_id: row.id, book: row.title, issued_at: row.issued_at, due_at: row.due_at, returned_at: null, fine_amount: 0, status: row.overdue ? "OVERDUE" : "ISSUED" }))),
};
