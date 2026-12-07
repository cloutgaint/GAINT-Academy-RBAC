import datetime as dt
from sqlalchemy import String, Text, DateTime, Float, Boolean, ForeignKey, UniqueConstraint, LargeBinary
from sqlalchemy.orm import Mapped, mapped_column
from .database import Base

def utcnow():
    return dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)

class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(180), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(120))
    role: Mapped[str] = mapped_column(String(80), index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    tenant_id: Mapped[int] = mapped_column(default=1, index=True)
    campus_id: Mapped[int] = mapped_column(default=1, index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)

class UserMfaSetting(Base):
    __tablename__ = "user_mfa_settings"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), primary_key=True)
    enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)

class AuthChallenge(Base):
    __tablename__ = "auth_challenges"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    purpose: Mapped[str] = mapped_column(String(30), index=True)
    challenge_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    code_hash: Mapped[str] = mapped_column(String(64))
    expires_at: Mapped[dt.datetime] = mapped_column(DateTime, index=True)
    attempts: Mapped[int] = mapped_column(default=0)
    consumed_at: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)

class PasswordResetToken(Base):
    __tablename__ = "password_reset_tokens"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    expires_at: Mapped[dt.datetime] = mapped_column(DateTime, index=True)
    consumed_at: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)

class RefreshToken(Base):
    __tablename__ = "refresh_tokens"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    tenant_id: Mapped[int] = mapped_column(index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    expires_at: Mapped[dt.datetime] = mapped_column(DateTime, index=True)
    revoked_at: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)

class ParentStudentLink(Base):
    __tablename__ = "parent_student_links"
    __table_args__ = (UniqueConstraint("parent_user_id","student_user_id", name="uq_parent_student"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    parent_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    student_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    relationship: Mapped[str] = mapped_column(String(40), default="Guardian")
    tenant_id: Mapped[int] = mapped_column(index=True)

class Record(Base):
    __tablename__ = "records"
    id: Mapped[int] = mapped_column(primary_key=True)
    tenant_id: Mapped[int] = mapped_column(index=True)
    campus_id: Mapped[int] = mapped_column(default=1, index=True)
    module: Mapped[str] = mapped_column(String(100), index=True)
    name: Mapped[str] = mapped_column(String(180), index=True)
    code: Mapped[str] = mapped_column(String(80), default="")
    category: Mapped[str] = mapped_column(String(80), default="General")
    status: Mapped[str] = mapped_column(String(30), default="Active")
    notes: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)

class StudentLocation(Base):
    __tablename__ = "student_locations"
    id: Mapped[int] = mapped_column(primary_key=True)
    student_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    tenant_id: Mapped[int] = mapped_column(index=True)
    campus_id: Mapped[int] = mapped_column(default=1, index=True)
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    accuracy: Mapped[float] = mapped_column(Float, default=0)
    source: Mapped[str] = mapped_column(String(30), default="MOBILE")
    tracking_context: Mapped[str] = mapped_column(String(40), default="TRANSPORT")
    status: Mapped[str] = mapped_column(String(30), default="ACTIVE")
    recorded_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow, index=True)

class SosEvent(Base):
    __tablename__ = "sos_events"
    id: Mapped[int] = mapped_column(primary_key=True)
    student_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    tenant_id: Mapped[int] = mapped_column(index=True)
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    status: Mapped[str] = mapped_column(String(30), default="OPEN")
    message: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)

class Audit(Base):
    __tablename__ = "audit_events"
    id: Mapped[int] = mapped_column(primary_key=True)
    tenant_id: Mapped[int] = mapped_column(index=True)
    actor: Mapped[str] = mapped_column(String(180))
    action: Mapped[str] = mapped_column(String(120))
    resource: Mapped[str] = mapped_column(String(180))
    details: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)

class Institution(Base):
    __tablename__ = "institutions"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=False)
    name: Mapped[str] = mapped_column(String(180))
    kind: Mapped[str] = mapped_column(String(20))
    academic_year: Mapped[str] = mapped_column(String(20), default="")
    address: Mapped[str] = mapped_column(String(250), default="")

class Campus(Base):
    __tablename__ = "campuses"
    __table_args__ = (UniqueConstraint("tenant_id","campus_code",name="uq_campus_scope"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    tenant_id: Mapped[int] = mapped_column(index=True)
    campus_code: Mapped[int] = mapped_column()
    name: Mapped[str] = mapped_column(String(180))

class RecordScope(Base):
    __tablename__ = "record_scopes"
    record_id: Mapped[int] = mapped_column(ForeignKey("records.id"),primary_key=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"),index=True)
    tenant_id: Mapped[int] = mapped_column(index=True)

class AcademicGroup(Base):
    __tablename__="academic_groups"
    __table_args__=(UniqueConstraint("tenant_id","campus_id","code",name="uq_academic_group"),)
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    campus_id: Mapped[int]=mapped_column()
    code: Mapped[str]=mapped_column(String(80))
    name: Mapped[str]=mapped_column(String(180))
    academic_year: Mapped[str]=mapped_column(String(20))

class AcademicAllocation(Base):
    __tablename__="academic_allocations"
    __table_args__=(UniqueConstraint("group_id","user_id",name="uq_group_user"),)
    id: Mapped[int]=mapped_column(primary_key=True)
    group_id: Mapped[int]=mapped_column(ForeignKey("academic_groups.id"))
    user_id: Mapped[int]=mapped_column(ForeignKey("users.id"))
    tenant_id: Mapped[int]=mapped_column(index=True)

class AttendanceSyncReceipt(Base):
    __tablename__="attendance_sync_receipts"
    __table_args__=(UniqueConstraint("tenant_id","user_id","request_key",name="uq_attendance_sync_request"),)
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    user_id: Mapped[int]=mapped_column(index=True)
    request_key: Mapped[str]=mapped_column(String(255))
    fingerprint: Mapped[str]=mapped_column(String(64))
    response_json: Mapped[str]=mapped_column(Text)

class AttendanceEntry(Base):
    __tablename__="attendance_entries"
    __table_args__=(UniqueConstraint("group_id","student_id","day",name="uq_daily_attendance"),)
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    group_id: Mapped[int]=mapped_column(ForeignKey("academic_groups.id"))
    student_id: Mapped[int]=mapped_column(ForeignKey("users.id"))
    day: Mapped[str]=mapped_column(String(10))
    status: Mapped[str]=mapped_column(String(20))
    revision: Mapped[int]=mapped_column(default=1,server_default="1")
    __mapper_args__={"version_id_col":revision}

class AcademicItem(Base):
    __tablename__="academic_items"
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    group_id: Mapped[int]=mapped_column(ForeignKey("academic_groups.id"),index=True)
    author_id: Mapped[int]=mapped_column(ForeignKey("users.id"))
    kind: Mapped[str]=mapped_column(String(30))
    title: Mapped[str]=mapped_column(String(180))
    subject: Mapped[str]=mapped_column(String(100))
    day: Mapped[str]=mapped_column(String(10))
    details: Mapped[str]=mapped_column(Text,default="")

class Notice(Base):
    __tablename__="notices"
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    author_id: Mapped[int]=mapped_column(ForeignKey("users.id"))
    title: Mapped[str]=mapped_column(String(180))
    body: Mapped[str]=mapped_column(Text)
    created_at: Mapped[dt.datetime]=mapped_column(DateTime,default=utcnow)

class NoticeRead(Base):
    __tablename__="notice_reads"
    notice_id: Mapped[int]=mapped_column(ForeignKey("notices.id"),primary_key=True)
    user_id: Mapped[int]=mapped_column(ForeignKey("users.id"),primary_key=True)

class AcademicSubmission(Base):
    __tablename__="academic_submissions"
    __table_args__=(UniqueConstraint("item_id","student_id",name="uq_item_submission"),)
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    item_id: Mapped[int]=mapped_column(ForeignKey("academic_items.id"))
    student_id: Mapped[int]=mapped_column(ForeignKey("users.id"))
    answer: Mapped[str]=mapped_column(Text,default="")
    marks: Mapped[int | None]=mapped_column(nullable=True)
    feedback: Mapped[str]=mapped_column(Text,default="")
    published: Mapped[bool]=mapped_column(Boolean,default=False)

class FeeInvoice(Base):
    __tablename__="fee_invoices"
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    student_id: Mapped[int]=mapped_column(ForeignKey("users.id"),index=True)
    title: Mapped[str]=mapped_column(String(180))
    amount_paise: Mapped[int]=mapped_column()
    due_date: Mapped[str]=mapped_column(String(10))

class FeeReceipt(Base):
    __tablename__="fee_receipts"
    __table_args__=(UniqueConstraint("tenant_id","reference",name="uq_fee_reference"),UniqueConstraint("invoice_id",name="uq_invoice_receipt"))
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    invoice_id: Mapped[int]=mapped_column(ForeignKey("fee_invoices.id"))
    reference: Mapped[str]=mapped_column(String(120))
    recorded_by: Mapped[int]=mapped_column(ForeignKey("users.id"))
    created_at: Mapped[dt.datetime]=mapped_column(DateTime,default=utcnow)

class StaffLeave(Base):
    __tablename__="staff_leaves"
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    user_id: Mapped[int]=mapped_column(ForeignKey("users.id"))
    start_day: Mapped[str]=mapped_column(String(10))
    end_day: Mapped[str]=mapped_column(String(10))
    reason: Mapped[str]=mapped_column(Text)
    status: Mapped[str]=mapped_column(String(20),default="Pending")

class LibraryCopy(Base):
    __tablename__="library_copies"
    __table_args__=(UniqueConstraint("tenant_id","accession",name="uq_library_accession"),)
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    campus_id: Mapped[int]=mapped_column()
    accession: Mapped[str]=mapped_column(String(80))
    title: Mapped[str]=mapped_column(String(180))
    borrower_id: Mapped[int | None]=mapped_column(ForeignKey("users.id"),nullable=True)
    due_day: Mapped[str]=mapped_column(String(10),default="")

class GatewayOrder(Base):
    __tablename__="gateway_orders"
    id: Mapped[str]=mapped_column(String(100),primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    invoice_id: Mapped[int]=mapped_column(ForeignKey("fee_invoices.id"),index=True)
    amount_paise: Mapped[int]=mapped_column()
    created_at: Mapped[dt.datetime]=mapped_column(DateTime,default=utcnow)

class StudentLeave(Base):
    __tablename__="student_leave_requests"
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    student_id: Mapped[int]=mapped_column(ForeignKey("users.id"))
    parent_id: Mapped[int]=mapped_column(ForeignKey("users.id"))
    start_day: Mapped[str]=mapped_column(String(10))
    end_day: Mapped[str]=mapped_column(String(10))
    reason: Mapped[str]=mapped_column(Text)
    status: Mapped[str]=mapped_column(String(20),default="Pending")

class AcademicSubject(Base):
    __tablename__="academic_subjects"
    __table_args__=(UniqueConstraint("tenant_id","code",name="uq_subject_code"),)
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    code: Mapped[str]=mapped_column(String(80))
    name: Mapped[str]=mapped_column(String(180))

class AcademicCourse(Base):
    __tablename__="academic_courses"
    __table_args__=(UniqueConstraint("tenant_id","code",name="uq_course_code"),)
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    code: Mapped[str]=mapped_column(String(80))
    name: Mapped[str]=mapped_column(String(180))
    semesters: Mapped[int]=mapped_column()

class AdmissionApplication(Base):
    __tablename__="admission_applications"
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    name: Mapped[str]=mapped_column(String(180))
    email: Mapped[str]=mapped_column(String(180))
    group_id: Mapped[int]=mapped_column(ForeignKey("academic_groups.id"))
    status: Mapped[str]=mapped_column(String(20),default="Pending")

class TimetableSlot(Base):
    __tablename__="timetable_slots"
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    group_id: Mapped[int]=mapped_column(ForeignKey("academic_groups.id"))
    subject_id: Mapped[int]=mapped_column(ForeignKey("academic_subjects.id"))
    teacher_id: Mapped[int]=mapped_column(ForeignKey("users.id"))
    day: Mapped[int]=mapped_column()
    start_time: Mapped[str]=mapped_column(String(5))
    end_time: Mapped[str]=mapped_column(String(5))

class SemesterSubject(Base):
    __tablename__="semester_subjects"
    __table_args__=(UniqueConstraint("course_id","semester","subject_id",name="uq_semester_subject"),)
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    course_id: Mapped[int]=mapped_column(ForeignKey("academic_courses.id"))
    semester: Mapped[int]=mapped_column()
    subject_id: Mapped[int]=mapped_column(ForeignKey("academic_subjects.id"))

class CourseEnrollment(Base):
    __tablename__="course_enrollments"
    __table_args__=(UniqueConstraint("student_id","course_id",name="uq_student_course"),)
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    student_id: Mapped[int]=mapped_column(ForeignKey("users.id"),index=True)
    course_id: Mapped[int]=mapped_column(ForeignKey("academic_courses.id"),index=True)
    semester: Mapped[int]=mapped_column(default=1)
    status: Mapped[str]=mapped_column(String(20),default="Active")

class TeacherSubjectAllocation(Base):
    __tablename__="teacher_subject_allocations"
    __table_args__=(UniqueConstraint("group_id","subject_id","teacher_id",name="uq_group_subject_teacher"),)
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    group_id: Mapped[int]=mapped_column(ForeignKey("academic_groups.id"),index=True)
    subject_id: Mapped[int]=mapped_column(ForeignKey("academic_subjects.id"),index=True)
    teacher_id: Mapped[int]=mapped_column(ForeignKey("users.id"),index=True)

class AcademicTerm(Base):
    __tablename__="academic_terms"
    __table_args__=(UniqueConstraint("tenant_id","name",name="uq_academic_term"),)
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    name: Mapped[str]=mapped_column(String(80))
    start_day: Mapped[str]=mapped_column(String(10))
    end_day: Mapped[str]=mapped_column(String(10))

class GradingBand(Base):
    __tablename__="grading_bands"
    __table_args__=(UniqueConstraint("tenant_id","label",name="uq_grading_band"),)
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    label: Mapped[str]=mapped_column(String(20))
    minimum_percent: Mapped[float]=mapped_column(Float)

class StudentProfile(Base):
    __tablename__="student_profiles"
    user_id: Mapped[int]=mapped_column(ForeignKey("users.id"),primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    phone: Mapped[str]=mapped_column(String(30),default="")
    date_of_birth: Mapped[str]=mapped_column(String(10),default="")
    address: Mapped[str]=mapped_column(Text,default="")
    emergency_contact: Mapped[str]=mapped_column(String(180),default="")
    blood_group: Mapped[str]=mapped_column(String(10),default="")
    updated_at: Mapped[dt.datetime]=mapped_column(DateTime,default=utcnow,onupdate=utcnow)

class RoleWorkflow(Base):
    """Typed ERP workflow row used by the Phase 08–11 operational domains."""
    __tablename__="role_workflows"
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    campus_id: Mapped[int]=mapped_column(default=1,index=True)
    kind: Mapped[str]=mapped_column(String(40),index=True)
    created_by: Mapped[int]=mapped_column(ForeignKey("users.id"),index=True)
    assigned_to: Mapped[int | None]=mapped_column(ForeignKey("users.id"),nullable=True,index=True)
    subject_user_id: Mapped[int | None]=mapped_column(ForeignKey("users.id"),nullable=True,index=True)
    group_id: Mapped[int | None]=mapped_column(ForeignKey("academic_groups.id"),nullable=True,index=True)
    title: Mapped[str]=mapped_column(String(180))
    details: Mapped[str]=mapped_column(Text,default="")
    status: Mapped[str]=mapped_column(String(30),default="Active",index=True)
    starts_at: Mapped[str]=mapped_column(String(30),default="")
    ends_at: Mapped[str]=mapped_column(String(30),default="")
    data_json: Mapped[str]=mapped_column(Text,default="{}")
    created_at: Mapped[dt.datetime]=mapped_column(DateTime,default=utcnow)
    updated_at: Mapped[dt.datetime]=mapped_column(DateTime,default=utcnow,onupdate=utcnow)

class PushSubscription(Base):
    __tablename__="push_subscriptions"
    __table_args__=(UniqueConstraint("tenant_id","user_id","device_token",name="uq_push_device"),)
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    user_id: Mapped[int]=mapped_column(ForeignKey("users.id"),index=True)
    platform: Mapped[str]=mapped_column(String(20))
    device_token: Mapped[str]=mapped_column(String(255))
    active: Mapped[bool]=mapped_column(Boolean,default=True)
    created_at: Mapped[dt.datetime]=mapped_column(DateTime,default=utcnow)

class WorkflowAttachment(Base):
    __tablename__="workflow_attachments"
    id: Mapped[int]=mapped_column(primary_key=True)
    workflow_id: Mapped[int]=mapped_column(ForeignKey("role_workflows.id"),index=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    filename: Mapped[str]=mapped_column(String(180))
    content_type: Mapped[str]=mapped_column(String(100))
    content: Mapped[bytes]=mapped_column(LargeBinary)
    created_at: Mapped[dt.datetime]=mapped_column(DateTime,default=utcnow)

class FeeStructure(Base):
    __tablename__="fee_structures"
    __table_args__=(UniqueConstraint("tenant_id","code",name="uq_fee_structure_code"),)
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    code: Mapped[str]=mapped_column(String(60))
    name: Mapped[str]=mapped_column(String(180))
    amount_paise: Mapped[int]=mapped_column()
    installments: Mapped[int]=mapped_column(default=1)
    late_fee_paise_per_day: Mapped[int]=mapped_column(default=0)
    active: Mapped[bool]=mapped_column(Boolean,default=True)

class FeeGroupAllocation(Base):
    __tablename__="fee_group_allocations"
    __table_args__=(UniqueConstraint("structure_id","group_id",name="uq_fee_group"),)
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    structure_id: Mapped[int]=mapped_column(ForeignKey("fee_structures.id"),index=True)
    group_id: Mapped[int]=mapped_column(ForeignKey("academic_groups.id"),index=True)

class FeeInstallment(Base):
    __tablename__="fee_installments"
    __table_args__=(UniqueConstraint("invoice_id","sequence",name="uq_invoice_installment"),)
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    invoice_id: Mapped[int]=mapped_column(ForeignKey("fee_invoices.id"),index=True)
    sequence: Mapped[int]=mapped_column()
    amount_paise: Mapped[int]=mapped_column()
    due_date: Mapped[str]=mapped_column(String(10))

class FeeInvoicePlan(Base):
    __tablename__="fee_invoice_plans"
    invoice_id: Mapped[int]=mapped_column(ForeignKey("fee_invoices.id"),primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    structure_id: Mapped[int]=mapped_column(ForeignKey("fee_structures.id"),index=True)

class FeePayment(Base):
    __tablename__="fee_payments"
    __table_args__=(UniqueConstraint("tenant_id","reference",name="uq_partial_payment_reference"),)
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    invoice_id: Mapped[int]=mapped_column(ForeignKey("fee_invoices.id"),index=True)
    amount_paise: Mapped[int]=mapped_column()
    reference: Mapped[str]=mapped_column(String(120))
    method: Mapped[str]=mapped_column(String(30))
    recorded_by: Mapped[int]=mapped_column(ForeignKey("users.id"))
    status: Mapped[str]=mapped_column(String(20),default="Captured")
    created_at: Mapped[dt.datetime]=mapped_column(DateTime,default=utcnow)

class FeeAdjustment(Base):
    __tablename__="fee_adjustments"
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    invoice_id: Mapped[int]=mapped_column(ForeignKey("fee_invoices.id"),index=True)
    kind: Mapped[str]=mapped_column(String(20))
    amount_paise: Mapped[int]=mapped_column()
    reason: Mapped[str]=mapped_column(Text)
    status: Mapped[str]=mapped_column(String(20),default="Pending")
    created_by: Mapped[int]=mapped_column(ForeignKey("users.id"))

class FeeRefund(Base):
    __tablename__="fee_refunds"
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    payment_id: Mapped[int]=mapped_column(ForeignKey("fee_payments.id"),index=True)
    amount_paise: Mapped[int]=mapped_column()
    reason: Mapped[str]=mapped_column(Text)
    status: Mapped[str]=mapped_column(String(20),default="Pending")
    reference: Mapped[str]=mapped_column(String(120),default="")
    created_by: Mapped[int]=mapped_column(ForeignKey("users.id"))

class ReconciliationRun(Base):
    __tablename__="reconciliation_runs"
    id: Mapped[int]=mapped_column(primary_key=True)
    tenant_id: Mapped[int]=mapped_column(index=True)
    statement_reference: Mapped[str]=mapped_column(String(120))
    matched_count: Mapped[int]=mapped_column(default=0)
    unmatched_count: Mapped[int]=mapped_column(default=0)
    details: Mapped[str]=mapped_column(Text,default="")
    created_by: Mapped[int]=mapped_column(ForeignKey("users.id"))
    created_at: Mapped[dt.datetime]=mapped_column(DateTime,default=utcnow)
