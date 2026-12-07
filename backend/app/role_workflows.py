import json
from datetime import date, datetime, timezone, timedelta
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy import or_, select, update, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .database import get_db
from .models import (
    AcademicAllocation,
    AcademicGroup,
    Audit,
    ParentStudentLink,
    PushSubscription,
    RoleWorkflow,
    StudentProfile,
    User,
    WorkflowAttachment,
)
from .permissions import require_op

router = APIRouter(prefix="/api/v1", tags=["role workflows"])

KINDS = {
    "EVENT", "GRIEVANCE", "HOSTEL", "ASSET", "VISITOR", "HEALTH",
    "REPORT", "MATERIAL", "TEACHER_NOTE", "MESSAGE", "PTM",
    "TRANSPORT", "ONLINE_EXAM", "EXAM_ATTEMPT", "NOTIFICATION", "MATERIAL_PROGRESS",
}
CREATABLE = {
    "Institution Admin": KINDS - {"EXAM_ATTEMPT", "MATERIAL_PROGRESS"},
    "Campus Admin": {"ASSET", "VISITOR", "EVENT", "HOSTEL", "HEALTH", "ONLINE_EXAM", "MATERIAL"},
    "Teacher": {"MATERIAL", "TEACHER_NOTE", "MESSAGE", "PTM", "ONLINE_EXAM", "EVENT"},
    "Student": {"GRIEVANCE", "EXAM_ATTEMPT"},
    "Parent / Guardian": {"GRIEVANCE", "MESSAGE", "PTM"},
}
STATUSES = {"Draft", "Proposed", "Active", "Published", "Pending", "Approved", "Rejected", "Resolved", "Completed", "Cancelled", "Read", "Submitted"}


class WorkflowIn(BaseModel):
    title: str = Field(min_length=1, max_length=180)
    details: str = Field(default="", max_length=20000)
    assigned_to: int | None = None
    subject_user_id: int | None = None
    group_id: int | None = None
    starts_at: str = Field(default="", max_length=30)
    ends_at: str = Field(default="", max_length=30)
    status: str = Field(default="Active", max_length=30)
    data: dict[str, Any] = Field(default_factory=dict)


class WorkflowUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=180)
    details: str | None = Field(default=None, max_length=20000)
    assigned_to: int | None = None
    subject_user_id: int | None = None
    group_id: int | None = None
    starts_at: str | None = Field(default=None, max_length=30)
    ends_at: str | None = Field(default=None, max_length=30)
    status: str | None = Field(default=None, max_length=30)
    data: dict[str, Any] | None = None


class ProfileIn(BaseModel):
    phone: str = Field(default="", max_length=30)
    date_of_birth: str = Field(default="", max_length=10)
    address: str = Field(default="", max_length=2000)
    emergency_contact: str = Field(default="", max_length=180)
    blood_group: str = Field(default="", max_length=10)


class PushIn(BaseModel):
    platform: Literal["android", "ios", "web"]
    device_token: str = Field(min_length=16, max_length=255)


def audit(db: Session, user: User, action: str, resource: str, details: str = ""):
    db.add(Audit(tenant_id=user.tenant_id, actor=user.email, action=action, resource=resource, details=details))


def linked_student_ids(db: Session, user: User):
    return select(ParentStudentLink.student_user_id).where(
        ParentStudentLink.parent_user_id == user.id,
        ParentStudentLink.tenant_id == user.tenant_id,
    )


def allocated_group_ids(user: User):
    return select(AcademicAllocation.group_id).where(
        AcademicAllocation.tenant_id == user.tenant_id,
        AcademicAllocation.user_id == user.id,
    )


def scoped_query(db: Session, user: User, kind: str):
    q = select(RoleWorkflow).where(RoleWorkflow.tenant_id == user.tenant_id, RoleWorkflow.kind == kind)
    if user.role == "Institution Admin":
        return q
    if user.role == "Campus Admin":
        if kind not in {"ASSET", "VISITOR", "EVENT", "GRIEVANCE", "HOSTEL", "HEALTH", "ONLINE_EXAM", "MATERIAL"}:
            raise HTTPException(403, "Campus workflow access denied")
        return q.where(RoleWorkflow.campus_id == user.campus_id)
    if user.role == "Teacher":
        if kind in {"EVENT", "TRANSPORT"}:
            return q.where(RoleWorkflow.campus_id == user.campus_id)
        if kind in {"MATERIAL", "ONLINE_EXAM"}:
            return q.where(or_(RoleWorkflow.created_by == user.id, RoleWorkflow.group_id.in_(allocated_group_ids(user))))
        return q.where(or_(RoleWorkflow.created_by == user.id, RoleWorkflow.assigned_to == user.id))
    if user.role == "Student":
        if kind in {"EVENT", "TRANSPORT"}:
            return q.where(RoleWorkflow.campus_id == user.campus_id, RoleWorkflow.status.in_(["Active", "Approved", "Published", "Completed"]))
        if kind in {"MATERIAL", "ONLINE_EXAM"}:
            return q.where(RoleWorkflow.group_id.in_(allocated_group_ids(user)), RoleWorkflow.status == "Published")
        return q.where(or_(RoleWorkflow.created_by == user.id, RoleWorkflow.assigned_to == user.id, RoleWorkflow.subject_user_id == user.id))
    if user.role == "Parent / Guardian":
        if kind in {"EVENT", "TRANSPORT"}:
            return q.where(RoleWorkflow.campus_id == user.campus_id, RoleWorkflow.status.in_(["Active", "Approved", "Published", "Completed"]))
        return q.where(or_(RoleWorkflow.created_by == user.id, RoleWorkflow.assigned_to == user.id, RoleWorkflow.subject_user_id.in_(linked_student_ids(db, user))))
    raise HTTPException(403, "Role workflow access denied")


def decode(row: RoleWorkflow, user: User):
    data = json.loads(row.data_json or "{}")
    if row.kind == "ONLINE_EXAM" and user.role in {"Student", "Parent / Guardian"}:
        data["questions"] = [{k: v for k, v in q.items() if k != "correct_answer"} for q in data.get("questions", [])]
    return {
        "id": row.id, "kind": row.kind, "title": row.title, "details": row.details,
        "status": row.status, "created_by": row.created_by, "assigned_to": row.assigned_to,
        "subject_user_id": row.subject_user_id, "group_id": row.group_id,
        "starts_at": row.starts_at, "ends_at": row.ends_at, "data": data,
        "created_at": row.created_at, "updated_at": row.updated_at,
    }


def validate_refs(db: Session, user: User, payload: WorkflowIn | WorkflowUpdate):
    for uid in (payload.assigned_to, payload.subject_user_id):
        if uid is not None:
            account = db.get(User, uid)
            if not account or account.tenant_id != user.tenant_id or not account.is_active or (user.role == "Campus Admin" and account.campus_id != user.campus_id):
                raise HTTPException(404, "Referenced account not found")
    if payload.group_id is not None:
        group = db.get(AcademicGroup, payload.group_id)
        if not group or group.tenant_id != user.tenant_id or (user.role == "Campus Admin" and group.campus_id != user.campus_id):
            raise HTTPException(404, "Academic group not found")


def exam_time(value):
    if not value:
        return None
    try:
        parsed = datetime.fromisoformat(value)
        return parsed.replace(tzinfo=timezone(timedelta(hours=5, minutes=30))) if parsed.tzinfo is None else parsed
    except (ValueError, TypeError):
        raise HTTPException(422, "Invalid examination schedule")


def validate_exam_schedule(start, end, now=None):
    start, end = exam_time(start), exam_time(end)
    if start and end and start >= end:
        raise HTTPException(422, "Exam end must follow start")
    if now is not None and ((start and now < start) or (end and now >= end)):
        raise HTTPException(409, "Examination is outside its scheduled window")


def validate_exam(data: dict):
    questions = data.get("questions")
    if not isinstance(questions, list) or not questions:
        raise HTTPException(422, "Online exam requires questions")
    for question in questions:
        if not isinstance(question, dict) or not str(question.get("prompt", "")).strip() or not isinstance(question.get("choices"), list) or len(question["choices"]) < 2 or question.get("correct_answer") not in question["choices"]:
            raise HTTPException(422, "Each question requires a prompt, choices, and valid correct answer")


def validate_operation(kind, data):
    fields = {
        "HOSTEL": ("building", "room", "bed"),
        "ASSET": ("asset_code", "category", "condition"),
        "VISITOR": ("visitor_name", "purpose", "host", "check_in"),
        "HEALTH": ("visit_date", "symptoms", "care"),
    }
    if kind not in fields:
        return
    for key in fields[kind]:
        value = data.get(key)
        if not isinstance(value, str) or not value.strip() or len(value) > 2000:
            raise HTTPException(422, f"Invalid or missing {key}")
    if kind == "ASSET" and (type(data.get("quantity")) is not int or not 1 <= data["quantity"] <= 1000000):
        raise HTTPException(422, "Quantity must be a positive integer")
    try:
        if kind == "VISITOR":
            datetime.fromisoformat(data["check_in"])
        if kind == "HEALTH":
            visit = date.fromisoformat(data["visit_date"])
            if data.get("follow_up") and date.fromisoformat(data["follow_up"]) < visit:
                raise ValueError()
    except (ValueError, TypeError):
        raise HTTPException(422, "Invalid operational date or date range")


def validate_operation_uniqueness(db, user, kind, data, status, subject_id=None, exclude_id=None):
    if kind not in {"HOSTEL", "ASSET"} or status in {"Cancelled", "Completed", "Rejected"}:
        return
    # Serialize institutional allocation changes using the tenant's stable admin row.
    admin_id = db.scalar(select(User.id).where(User.tenant_id == user.tenant_id,
        User.role == "Institution Admin").order_by(User.id).limit(1))
    if admin_id is None:
        raise HTTPException(409, "Institution administrator is required")
    db.execute(update(User).where(User.id == admin_id).values(id=User.id))
    rows = db.scalars(select(RoleWorkflow).where(RoleWorkflow.tenant_id == user.tenant_id,
        RoleWorkflow.kind == kind, RoleWorkflow.status.notin_(["Cancelled", "Completed", "Rejected"]))).all()
    keys = ("building", "room", "bed") if kind == "HOSTEL" else ("asset_code",)
    def normalized(values):
        return tuple(str(values.get(key, "")).strip().casefold() for key in keys)
    target_campus = user.campus_id
    if exclude_id is not None:
        existing = db.get(RoleWorkflow, exclude_id)
        if existing and existing.tenant_id == user.tenant_id:
            target_campus = existing.campus_id
    for row in rows:
        if row.id == exclude_id:
            continue
        if kind == "HOSTEL" and row.subject_user_id == subject_id:
            raise HTTPException(409, "Student already has an active hostel allocation")
        if kind == "HOSTEL" and row.campus_id != target_campus:
            continue
        if normalized(json.loads(row.data_json or "{}")) == normalized(data):
            raise HTTPException(409, "Hostel bed already allocated" if kind == "HOSTEL" else "Asset code already exists")


@router.put("/institution-operations/{kind}/{workflow_id}/complete")
def complete_operation(kind: str, workflow_id: int, user: User = Depends(require_op("workflow.write")), db: Session = Depends(get_db)):
    kind = kind.upper()
    if kind not in {"VISITOR", "HEALTH"} or (user.role != "Institution Admin" and not (user.role == "Campus Admin" and kind in {"VISITOR", "HEALTH"})):
        raise HTTPException(403, "Operation completion is not permitted")
    row = db.scalar(scoped_query(db, user, kind).where(RoleWorkflow.id == workflow_id))
    if not row:
        raise HTTPException(404, "Operation not found")
    db.execute(update(RoleWorkflow).where(RoleWorkflow.id == row.id).values(updated_at=RoleWorkflow.updated_at))
    db.refresh(row)
    if row.status == "Completed":
        return decode(row, user)
    if row.status not in {"Active", "Approved", "Pending"}:
        raise HTTPException(409, "Operation cannot be completed from its current status")
    data = json.loads(row.data_json or "{}")
    data["check_out" if kind == "VISITOR" else "follow_up_completed_at"] = datetime.now(timezone.utc).isoformat()
    row.data_json = json.dumps(data)
    row.status = "Completed"
    audit(db, user, f"{kind}_COMPLETE", f"workflow:{row.id}")
    db.commit(); db.refresh(row)
    return decode(row, user)


@router.get("/workflow-recipients")
def workflow_recipients(user: User = Depends(require_op("workflow.read")), db: Session = Depends(get_db)):
    q = select(User).where(User.tenant_id == user.tenant_id, User.is_active.is_(True), User.id != user.id)
    if user.role == "Campus Admin": q = q.where(User.campus_id == user.campus_id)
    elif user.role == "Parent / Guardian": q = q.where(User.role == "Teacher")
    elif user.role == "Teacher": q = q.where(User.role.in_(["Student", "Parent / Guardian"]))
    elif user.role == "Student": q = q.where(User.role == "Teacher")
    return [{"id": x.id, "name": x.name, "role": x.role} for x in db.scalars(q.order_by(User.name).limit(500)).all()]


@router.get("/workflows/{kind}")
def list_workflows(kind: str, offset: int = Query(0, ge=0), limit: int = Query(100, ge=1, le=200), user: User = Depends(require_op("workflow.read")), db: Session = Depends(get_db)):
    kind = kind.upper()
    if kind not in KINDS:
        raise HTTPException(404, "Unknown workflow")
    rows = db.scalars(scoped_query(db, user, kind).order_by(RoleWorkflow.id.desc()).offset(offset).limit(limit)).all()
    return [decode(row, user) for row in rows]


@router.post("/workflows/{kind}", status_code=201)
def create_workflow(kind: str, payload: WorkflowIn, user: User = Depends(require_op("workflow.write")), db: Session = Depends(get_db)):
    kind = kind.upper()
    if kind not in CREATABLE.get(user.role, set()):
        raise HTTPException(403, "This role cannot create this workflow")
    if payload.status not in STATUSES:
        raise HTTPException(422, "Invalid workflow status")
    if user.role == "Campus Admin" and payload.assigned_to is not None:
        raise HTTPException(403, "Campus workflow references are not supported")
    validate_refs(db, user, payload)
    validate_operation(kind, payload.data)
    validate_operation_uniqueness(db, user, kind, payload.data, payload.status, payload.subject_user_id)
    if kind in {"HOSTEL", "HEALTH"}:
        student = db.get(User, payload.subject_user_id) if payload.subject_user_id else None
        if not student or student.role != "Student":
            raise HTTPException(422, "Student account is required")
    if kind in {"MESSAGE", "PTM"}:
        if not payload.assigned_to:
            raise HTTPException(422, "Recipient is required")
        recipient = db.get(User, payload.assigned_to)
        allowed_recipient_roles = {"Teacher": {"Student", "Parent / Guardian"}, "Parent / Guardian": {"Teacher"}, "Institution Admin": set(r.role for r in db.scalars(select(User).where(User.tenant_id == user.tenant_id)).all())}
        if recipient.role not in allowed_recipient_roles.get(user.role, set()):
            raise HTTPException(403, "Recipient is not available for this workflow")
    if kind in {"MATERIAL", "ONLINE_EXAM"}:
        if not payload.group_id:
            raise HTTPException(422, "Academic group is required")
        if user.role == "Teacher" and not db.scalar(select(AcademicAllocation.group_id).where(AcademicAllocation.tenant_id == user.tenant_id, AcademicAllocation.user_id == user.id, AcademicAllocation.group_id == payload.group_id)):
            raise HTTPException(403, "Academic group is not assigned to teacher")
    if kind == "ONLINE_EXAM":
        validate_exam(payload.data)
        validate_exam_schedule(payload.starts_at, payload.ends_at)
        if not payload.group_id:
            raise HTTPException(422, "Online exam requires an academic group")
    if kind == "EXAM_ATTEMPT":
        exam_id = payload.data.get("exam_id")
        answers = payload.data.get("answers")
        exam = db.scalar(scoped_query(db, user, "ONLINE_EXAM").where(RoleWorkflow.id == exam_id, RoleWorkflow.status == "Published"))
        if not exam or not isinstance(answers, list):
            raise HTTPException(404, "Published online exam not found")
        db.execute(update(RoleWorkflow).where(RoleWorkflow.id == exam.id).values(updated_at=RoleWorkflow.updated_at))
        db.refresh(exam)
        if exam.status != "Published":
            raise HTTPException(409, "Examination is no longer published")
        validate_exam_schedule(exam.starts_at, exam.ends_at, datetime.now(timezone.utc))
        existing = db.scalars(select(RoleWorkflow).where(RoleWorkflow.tenant_id == user.tenant_id, RoleWorkflow.kind == "EXAM_ATTEMPT", RoleWorkflow.created_by == user.id)).all()
        if any(json.loads(item.data_json).get("exam_id") == exam.id for item in existing):
            raise HTTPException(409, "Online exam already submitted")
        questions = json.loads(exam.data_json).get("questions", [])
        if len(answers) != len(questions) or any(answer not in q["choices"] for answer, q in zip(answers, questions)):
            raise HTTPException(422, "Provide one valid answer for every question")
        score = sum(1 for i, q in enumerate(questions) if i < len(answers) and answers[i] == q.get("correct_answer"))
        payload = WorkflowIn(title=exam.title, details="Online exam submission", group_id=exam.group_id, subject_user_id=user.id, status="Submitted", data={"exam_id": exam.id, "answers": answers, "score": score, "total": len(questions)})
    if kind == "GRIEVANCE":
        payload.status = "Pending"
    if kind == "EVENT" and user.role == "Teacher":
        payload.status = "Proposed"
    row = RoleWorkflow(tenant_id=user.tenant_id, campus_id=user.campus_id, kind=kind, created_by=user.id,
        assigned_to=payload.assigned_to, subject_user_id=payload.subject_user_id, group_id=payload.group_id,
        title=payload.title.strip(), details=payload.details.strip(), status=payload.status,
        starts_at=payload.starts_at, ends_at=payload.ends_at, data_json=json.dumps(payload.data, sort_keys=True))
    db.add(row); db.flush()
    if kind == "NOTIFICATION":
        from .push_delivery import deliver_push
        delivery = deliver_push(db, user.tenant_id, payload.assigned_to, payload.title, payload.details, {"workflow_id": row.id, **payload.data})
        row.data_json = json.dumps({**payload.data, "delivery": delivery}, sort_keys=True)
    audit(db, user, f"{kind}_CREATE", f"workflow:{row.id}"); db.commit()
    return decode(row, user)


@router.get("/online-exams/{exam_id}/results")
def online_exam_results(exam_id: int, offset: int = Query(0, ge=0), limit: int = Query(50, ge=1, le=200), user: User = Depends(require_op("workflow.read")), db: Session = Depends(get_db)):
    if user.role not in {"Institution Admin", "Teacher", "Campus Admin"}:
        raise HTTPException(403, "Examination reporting access denied")
    exam = db.scalar(scoped_query(db, user, "ONLINE_EXAM").where(RoleWorkflow.id == exam_id))
    if not exam or (user.role == "Teacher" and exam.created_by != user.id):
        raise HTTPException(404, "Examination not found")
    attempts = db.scalars(select(RoleWorkflow).where(
        RoleWorkflow.tenant_id == user.tenant_id,
        RoleWorkflow.kind == "EXAM_ATTEMPT",
        RoleWorkflow.group_id == exam.group_id,
        RoleWorkflow.campus_id == exam.campus_id,
    ).order_by(RoleWorkflow.id)).all()
    rows = []
    for attempt in attempts:
        data = json.loads(attempt.data_json)
        if data.get("exam_id") != exam.id:
            continue
        student = db.get(User, attempt.created_by)
        rows.append({"id": attempt.id, "student_id": attempt.created_by,
                     "student_name": student.name if student and student.tenant_id == user.tenant_id else "",
                     "score": data.get("score", 0), "total": data.get("total", 0),
                     "submitted_at": attempt.created_at})
    percentages = [100 * row["score"] / row["total"] for row in rows if row["total"] > 0]
    return {"exam_id": exam.id, "title": exam.title, "attempt_count": len(rows),
            "average_percentage": round(sum(percentages) / len(percentages), 2) if percentages else None,
            "offset": offset, "limit": limit, "rows": rows[offset:offset+limit]}


@router.put("/workflows/{kind}/{workflow_id}")
def update_workflow(kind: str, workflow_id: int, payload: WorkflowUpdate, user: User = Depends(require_op("workflow.write")), db: Session = Depends(get_db)):
    kind = kind.upper()
    row = db.scalar(scoped_query(db, user, kind).where(RoleWorkflow.id == workflow_id)) if kind in KINDS else None
    if not row:
        raise HTTPException(404, "Workflow not found")
    if kind in {"EXAM_ATTEMPT", "MATERIAL_PROGRESS"}:
        raise HTTPException(409, "Recorded academic outcomes cannot be edited")
    creator_edit = row.created_by == user.id and row.status in {"Draft", "Pending", "Proposed", "Active"}
    recipient_action = row.assigned_to == user.id and (
        (payload.status == "Read" and row.kind in {"MESSAGE", "NOTIFICATION"}) or
        (payload.status in {"Approved", "Rejected"} and row.kind == "PTM")
    )
    if user.role == "Campus Admin" and payload.assigned_to is not None:
        raise HTTPException(403, "Campus workflow references cannot be reassigned")
    if user.role not in {"Institution Admin", "Campus Admin"} and not creator_edit and not recipient_action:
        raise HTTPException(403, "Workflow cannot be changed")
    validate_refs(db, user, payload)
    changes = payload.model_dump(exclude_unset=True)
    if recipient_action and not creator_edit and user.role not in {"Institution Admin", "Campus Admin"} and set(changes) != {"status"}:
        raise HTTPException(403, "Recipient may only change status")
    if user.role == "Campus Admin":
        validate_refs(db, user, WorkflowUpdate(group_id=changes.get("group_id", row.group_id), subject_user_id=changes.get("subject_user_id", row.subject_user_id)))
    if kind in {"HOSTEL", "ASSET", "VISITOR", "HEALTH"} and "data" in changes:
        validate_operation(kind, changes["data"] or {})
    if kind in {"HOSTEL", "HEALTH"} and "subject_user_id" in changes:
        student = db.get(User, changes["subject_user_id"]) if changes["subject_user_id"] else None
        if not student or student.role != "Student":
            raise HTTPException(422, "Student account is required")
    if kind in {"HOSTEL", "ASSET"}:
        validate_operation_uniqueness(db, user, kind, changes.get("data", json.loads(row.data_json or "{}")),
            changes.get("status", row.status), changes.get("subject_user_id", row.subject_user_id), row.id)
    if changes.get("status") and changes["status"] not in STATUSES:
        raise HTTPException(422, "Invalid workflow status")
    if row.kind in {"MATERIAL", "ONLINE_EXAM"}:
        group_id = changes.get("group_id", row.group_id)
        if not group_id:
            raise HTTPException(422, "Academic group is required")
        if user.role == "Teacher" and not db.scalar(select(AcademicAllocation.group_id).where(AcademicAllocation.tenant_id == user.tenant_id, AcademicAllocation.user_id == user.id, AcademicAllocation.group_id == group_id)):
            raise HTTPException(403, "Academic group is not assigned to teacher")
    if row.kind == "ONLINE_EXAM":
        if row.status == "Published" and any(key in changes for key in ("data", "group_id", "starts_at", "ends_at")):
            raise HTTPException(409, "Published examination questions and schedule cannot be changed")
        if row.status == "Published" and changes.get("status", "Published") not in {"Published", "Cancelled"}:
            raise HTTPException(409, "Published examination cannot return to draft")
        validate_exam_schedule(changes.get("starts_at", row.starts_at), changes.get("ends_at", row.ends_at))
    if row.kind == "ONLINE_EXAM" and changes.get("data") is not None:
        validate_exam(changes["data"])
    for key, value in changes.items():
        setattr(row, "data_json" if key == "data" else key, json.dumps(value, sort_keys=True) if key == "data" else value)
    audit(db, user, f"{kind}_UPDATE", f"workflow:{row.id}", row.status); db.commit(); db.refresh(row)
    return decode(row, user)


@router.delete("/workflows/{kind}/{workflow_id}")
def delete_workflow(kind: str, workflow_id: int, user: User = Depends(require_op("workflow.write")), db: Session = Depends(get_db)):
    kind = kind.upper()
    row = db.scalar(scoped_query(db, user, kind).where(RoleWorkflow.id == workflow_id)) if kind in KINDS else None
    if not row:
        raise HTTPException(404, "Workflow not found")
    if kind in {"EXAM_ATTEMPT", "MATERIAL_PROGRESS"} or (kind in {"ONLINE_EXAM", "MATERIAL"} and row.status != "Draft"):
        raise HTTPException(409, "Recorded academic outcomes and non-draft learning records cannot be deleted")
    if user.role != "Institution Admin" and not (row.created_by == user.id and row.status in {"Draft", "Pending", "Proposed"}):
        raise HTTPException(403, "Workflow cannot be deleted")
    db.delete(row); audit(db, user, f"{kind}_DELETE", f"workflow:{workflow_id}"); db.commit()
    return {"ok": True}


@router.put("/learning-materials/{material_id}/complete")
def complete_material(material_id: int, user: User = Depends(require_op("workflow.write")), db: Session = Depends(get_db)):
    if user.role != "Student":
        raise HTTPException(403, "Only students can record learning completion")
    material = db.scalar(scoped_query(db, user, "MATERIAL").where(RoleWorkflow.id == material_id))
    if not material:
        raise HTTPException(404, "Learning material not found")
    db.execute(update(RoleWorkflow).where(RoleWorkflow.id == material.id).values(updated_at=RoleWorkflow.updated_at))
    db.refresh(material)
    if material.status != "Published":
        raise HTTPException(409, "Material is no longer published")
    records = db.scalars(select(RoleWorkflow).where(RoleWorkflow.tenant_id == user.tenant_id,
        RoleWorkflow.kind == "MATERIAL_PROGRESS", RoleWorkflow.created_by == user.id)).all()
    for record in records:
        if json.loads(record.data_json).get("material_id") == material.id:
            return decode(record, user)
    record = RoleWorkflow(tenant_id=user.tenant_id, campus_id=user.campus_id, kind="MATERIAL_PROGRESS",
        created_by=user.id, subject_user_id=user.id, group_id=material.group_id, title=material.title,
        status="Completed", data_json=json.dumps({"material_id": material.id}))
    db.add(record); db.flush()
    audit(db, user, "MATERIAL_COMPLETE", f"workflow:{material.id}")
    db.commit(); db.refresh(record)
    return decode(record, user)


@router.get("/learning-materials/{material_id}/progress")
def material_progress(material_id: int, user: User = Depends(require_op("workflow.read")), db: Session = Depends(get_db)):
    if user.role not in {"Teacher", "Institution Admin"}:
        raise HTTPException(403, "Learning report access denied")
    material = db.scalar(scoped_query(db, user, "MATERIAL").where(RoleWorkflow.id == material_id))
    if not material or (user.role == "Teacher" and material.created_by != user.id):
        raise HTTPException(404, "Learning material not found")
    students = db.scalars(select(User).join(AcademicAllocation, AcademicAllocation.user_id == User.id).where(
        User.tenant_id == user.tenant_id, User.role == "Student", User.is_active.is_(True),
        AcademicAllocation.tenant_id == user.tenant_id, AcademicAllocation.group_id == material.group_id)).unique().all()
    records = db.scalars(select(RoleWorkflow).where(RoleWorkflow.tenant_id == user.tenant_id,
        RoleWorkflow.kind == "MATERIAL_PROGRESS", RoleWorkflow.group_id == material.group_id)).all()
    completed = {r.created_by for r in records if json.loads(r.data_json).get("material_id") == material.id}
    return {"title": material.title, "rows": [{"student_id": student.id, "student_name": student.name,
        "completed": student.id in completed} for student in students]}


@router.post("/workflows/MATERIAL/{workflow_id}/attachment", status_code=201)
async def upload_material(workflow_id: int, upload: UploadFile = File(...), user: User = Depends(require_op("workflow.write")), db: Session = Depends(get_db)):
    row = db.scalar(scoped_query(db, user, "MATERIAL").where(RoleWorkflow.id == workflow_id))
    if not row or (user.role not in {"Institution Admin", "Campus Admin"} and row.created_by != user.id):
        raise HTTPException(404, "Learning material not found")
    content = await upload.read(10_000_001)
    if not content or len(content) > 10_000_000:
        raise HTTPException(422, "Material file must be between 1 byte and 10 MB")
    allowed = {"application/pdf", "video/mp4", "audio/mpeg", "image/png", "image/jpeg", "text/plain"}
    if upload.content_type not in allowed:
        raise HTTPException(422, "Unsupported learning material file type")
    attachment = WorkflowAttachment(workflow_id=row.id, tenant_id=user.tenant_id, filename=(upload.filename or "material")[:180], content_type=upload.content_type, content=content)
    db.add(attachment); db.flush()
    metadata=json.loads(row.data_json or "{}");metadata.setdefault("attachments",[]).append({"id":attachment.id,"filename":attachment.filename,"content_type":attachment.content_type,"size":len(content)});row.data_json=json.dumps(metadata,sort_keys=True)
    audit(db, user, "MATERIAL_UPLOAD", f"workflow:{row.id}", attachment.filename); db.commit()
    return {"id": attachment.id, "filename": attachment.filename, "content_type": attachment.content_type, "size": len(content)}


@router.get("/workflows/MATERIAL/{workflow_id}/attachment/{attachment_id}")
def download_material(workflow_id: int, attachment_id: int, user: User = Depends(require_op("workflow.read")), db: Session = Depends(get_db)):
    row = db.scalar(scoped_query(db, user, "MATERIAL").where(RoleWorkflow.id == workflow_id))
    attachment = db.scalar(select(WorkflowAttachment).where(WorkflowAttachment.id == attachment_id, WorkflowAttachment.workflow_id == workflow_id, WorkflowAttachment.tenant_id == user.tenant_id))
    if not row or not attachment: raise HTTPException(404, "Learning material attachment not found")
    safe = attachment.filename.replace('"', "")
    return Response(attachment.content, media_type=attachment.content_type, headers={"Content-Disposition": f'attachment; filename="{safe}"', "Cache-Control": "private, no-store"})


@router.get("/profile/me")
def my_profile(user: User = Depends(require_op("workflow.profile")), db: Session = Depends(get_db)):
    profile = db.get(StudentProfile, user.id)
    return {"user_id": user.id, "name": user.name, "email": user.email, "role": user.role,
        "phone": profile.phone if profile else "", "date_of_birth": profile.date_of_birth if profile else "",
        "address": profile.address if profile else "", "emergency_contact": profile.emergency_contact if profile else "",
        "blood_group": profile.blood_group if profile else ""}


@router.put("/profile/me")
def update_profile(payload: ProfileIn, user: User = Depends(require_op("workflow.profile")), db: Session = Depends(get_db)):
    if user.role != "Student":
        raise HTTPException(403, "Only students can update their own profile")
    if payload.date_of_birth:
        try:
            if date.fromisoformat(payload.date_of_birth)>date.today():raise ValueError()
        except ValueError: raise HTTPException(422, "Invalid date of birth")
    profile = db.get(StudentProfile, user.id) or StudentProfile(user_id=user.id, tenant_id=user.tenant_id)
    for key, value in payload.model_dump().items(): setattr(profile, key, value.strip())
    db.add(profile); audit(db, user, "PROFILE_UPDATE", f"user:{user.id}"); db.commit()
    return my_profile(user, db)


@router.post("/push-subscriptions", status_code=201)
def register_push(payload: PushIn, user: User = Depends(require_op("workflow.push")), db: Session = Depends(get_db)):
    row = db.scalar(select(PushSubscription).where(PushSubscription.tenant_id == user.tenant_id, PushSubscription.user_id == user.id, PushSubscription.device_token == payload.device_token))
    if row: row.active = True; row.platform = payload.platform
    else: row = PushSubscription(tenant_id=user.tenant_id, user_id=user.id, **payload.model_dump()); db.add(row)
    try: db.commit()
    except IntegrityError: db.rollback(); raise HTTPException(409, "Device is already registered")
    return {"id": row.id, "active": row.active}


@router.delete("/push-subscriptions/{subscription_id}")
def unregister_push(subscription_id: int, user: User = Depends(require_op("workflow.push")), db: Session = Depends(get_db)):
    row = db.scalar(select(PushSubscription).where(PushSubscription.id == subscription_id, PushSubscription.tenant_id == user.tenant_id, PushSubscription.user_id == user.id))
    if not row: raise HTTPException(404, "Subscription not found")
    row.active = False; db.commit(); return {"active": False}


@router.get("/institution-reports/summary")
def institution_summary(start: date | None = None, end: date | None = None, user: User = Depends(require_op("workflow.admin")), db: Session = Depends(get_db)):
    if start and end and start > end:
        raise HTTPException(422, "Start date must not follow end date")
    if end == date.max:
        raise HTTPException(422, "End date is outside supported range")
    if user.role not in {"Institution Admin", "Campus Admin"}:
        raise HTTPException(403, "Reporting access denied")
    def counts(model, column):
        query = select(column, func.count(model.id)).where(model.tenant_id == user.tenant_id)
        if user.role == "Campus Admin":
            query = query.where(model.campus_id == user.campus_id)
            if model is RoleWorkflow:
                query = query.where(model.kind.in_(CREATABLE["Campus Admin"] | {"GRIEVANCE"}))
        if model is RoleWorkflow:
            if start:
                query = query.where(model.created_at >= datetime.combine(start, datetime.min.time()))
            if end:
                query = query.where(model.created_at < datetime.combine(end + timedelta(days=1), datetime.min.time()))
        return dict(db.execute(query.group_by(column)).all())
    by_role = counts(User, User.role)
    by_kind = counts(RoleWorkflow, RoleWorkflow.kind)
    by_status = counts(RoleWorkflow, RoleWorkflow.status)
    audit(db, user, "INSTITUTION_REPORT", "workflow-summary"); db.commit()
    return {"users_by_role": by_role, "workflows_by_kind": by_kind, "workflows_by_status": by_status}


@router.get("/institution-reports/export")
def export_institution_report(format: Literal["pdf", "xlsx"], start: date | None = None, end: date | None = None, user: User = Depends(require_op("workflow.admin")), db: Session = Depends(get_db)):
    from io import BytesIO
    summary = institution_summary(start=start, end=end, user=user, db=db)
    scope = "Campus" if user.role == "Campus Admin" else "Institution"
    rows = [["Report", "Category", "Count"]]
    for section, values in summary.items():
        for category, count in sorted(values.items()):
            rows.append([section.replace("_", " "), category, count])
    period = f"Workflow dates (UTC): {start or 'All'} to {end or 'All'}; user counts are current."
    output = BytesIO()
    if format == "pdf":
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
        from reportlab.lib.styles import getSampleStyleSheet
        from reportlab.lib import colors
        from xml.sax.saxutils import escape
        styles = getSampleStyleSheet()
        table = Table([[Paragraph(escape(str(cell)), styles["BodyText"]) for cell in row] for row in rows], colWidths=[170, 230, 70], repeatRows=1)
        table.setStyle(TableStyle([("BACKGROUND", (0,0), (-1,0), colors.lightgrey), ("GRID", (0,0), (-1,-1), 0.25, colors.grey), ("VALIGN", (0,0), (-1,-1), "TOP")]))
        SimpleDocTemplate(output).build([Paragraph(f"{scope} report", styles["Title"]), Paragraph(period, styles["BodyText"]), Spacer(1,12), table])
        mime = "application/pdf"
    else:
        from openpyxl import Workbook
        from openpyxl.styles import Font
        workbook = Workbook()
        sheet = workbook.active
        sheet.title = "Summary"
        sheet.append([f"{scope} report"])
        sheet.append([period])
        for row in rows:
            sheet.append(row)
            for cell in sheet[sheet.max_row]:
                if isinstance(cell.value, str):
                    cell.data_type = "s"
        for cell in sheet[3]:
            cell.font = Font(bold=True)
        sheet.freeze_panes = "A4"
        sheet.column_dimensions["A"].width = 28
        sheet.column_dimensions["B"].width = 32
        sheet.column_dimensions["C"].width = 14
        workbook.save(output)
        mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    return Response(output.getvalue(), media_type=mime, headers={"Content-Disposition": f'attachment; filename="{scope.lower()}-report.{format}"', "Cache-Control": "private, no-store"})
