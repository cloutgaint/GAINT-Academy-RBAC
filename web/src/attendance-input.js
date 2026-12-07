const statuses = ["Present", "Absent", "Late", "Excused"];
export function validateAttendancePayload(data, now = new Date()) {
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const parsed = typeof data?.day === "string" ? new Date(`${data.day}T00:00:00Z`) : new Date(NaN);
  if (!Number.isSafeInteger(data?.student_id) || data.student_id <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(data.day) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== data.day || data.day > today || !statuses.includes(data.status) || !Object.hasOwn(data, "expected_status") || (data.expected_status !== null && !statuses.includes(data.expected_status))) throw new Error("Attendance requires a valid student, nonfuture date, status and last observed server status");
  if (Object.hasOwn(data,"expected_revision") && data.expected_revision !== null && (!Number.isSafeInteger(data.expected_revision)||data.expected_revision<1)) throw new Error("Invalid attendance revision");
  return {...(Object.hasOwn(data,"expected_revision")?{expected_revision:data.expected_revision}:{}),student_id: data.student_id, day: data.day, status: data.status, expected_status: data.expected_status};
}
