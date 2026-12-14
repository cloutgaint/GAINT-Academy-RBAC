import datetime as dt
from sqlalchemy import String, Text, DateTime, Float, Boolean, ForeignKey, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column
from .database import Base

def utcnow():
    return dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)

class Institution(Base):
    __tablename__ = "institutions"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(180))
    institution_type: Mapped[str] = mapped_column(String(30), default="UNIVERSITY", index=True)
    code: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)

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

class Grievance(Base):
    __tablename__ = "grievances"
    __table_args__ = (UniqueConstraint("tenant_id","ticket_no", name="uq_grievance_ticket"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    tenant_id: Mapped[int] = mapped_column(index=True)
    campus_id: Mapped[int] = mapped_column(default=1, index=True)
    created_by_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    ticket_no: Mapped[str] = mapped_column(String(40))
    category: Mapped[str] = mapped_column(String(80), default="General")
    subject: Mapped[str] = mapped_column(String(180))
    details: Mapped[str] = mapped_column(Text)
    priority: Mapped[str] = mapped_column(String(20), default="Normal")
    status: Mapped[str] = mapped_column(String(30), default="Open")
    latest_update: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)

class StudentLeaveRequest(Base):
    __tablename__ = "student_leave_requests"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    tenant_id: Mapped[int] = mapped_column(Integer, index=True)
    student_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    requested_by_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    leave_type: Mapped[str] = mapped_column(String(60), default="Casual")
    start_date: Mapped[dt.datetime] = mapped_column(DateTime)
    end_date: Mapped[dt.datetime] = mapped_column(DateTime)
    reason: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(30), default="PENDING")
    reviewer_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    reviewer_note: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)

class TeacherLeaveRequest(Base):
    __tablename__ = "teacher_leave_requests"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    tenant_id: Mapped[int] = mapped_column(Integer, index=True)
    teacher_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    leave_type: Mapped[str] = mapped_column(String(60), default="Casual")
    start_date: Mapped[dt.datetime] = mapped_column(DateTime)
    end_date: Mapped[dt.datetime] = mapped_column(DateTime)
    reason: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(30), default="PENDING")
    reviewer_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    reviewer_note: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)

class CommunicationMessage(Base):
    __tablename__ = "communication_messages"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    tenant_id: Mapped[int] = mapped_column(Integer, index=True)
    sender_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    recipient_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    student_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    subject: Mapped[str] = mapped_column(String(180))
    body: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(30), default="SENT")
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)

class TeacherNote(Base):
    __tablename__ = "teacher_notes"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    tenant_id: Mapped[int] = mapped_column(Integer, index=True)
    teacher_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    student_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    unit_id: Mapped[int | None] = mapped_column(ForeignKey("academic_units.id"), nullable=True, index=True)
    subject: Mapped[str] = mapped_column(String(180))
    note: Mapped[str] = mapped_column(Text)
    visibility: Mapped[str] = mapped_column(String(30), default="PRIVATE")
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=dt.datetime.utcnow)

class AcademyEvent(Base):
    __tablename__ = "academy_events"
    id: Mapped[int] = mapped_column(primary_key=True)
    tenant_id: Mapped[int] = mapped_column(index=True)
    campus_id: Mapped[int | None] = mapped_column(nullable=True, index=True)
    title: Mapped[str] = mapped_column(String(180))
    event_type: Mapped[str] = mapped_column(String(60), default="General")
    venue: Mapped[str] = mapped_column(String(180), default="")
    starts_at: Mapped[dt.datetime] = mapped_column(DateTime, index=True)
    ends_at: Mapped[dt.datetime] = mapped_column(DateTime)
    organizer_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    audience_role: Mapped[str] = mapped_column(String(60), default="ALL")
    registration_required: Mapped[bool] = mapped_column(Boolean, default=False)
    registration_deadline: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)
    status: Mapped[str] = mapped_column(String(30), default="Published")

class EventRegistration(Base):
    __tablename__ = "event_registrations"
    __table_args__ = (UniqueConstraint("tenant_id","event_id","user_id", name="uq_event_registration_user"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    tenant_id: Mapped[int] = mapped_column(index=True)
    event_id: Mapped[int] = mapped_column(ForeignKey("academy_events.id"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    status: Mapped[str] = mapped_column(String(30), default="Registered")
    registered_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)

class LibraryBook(Base):
    __tablename__ = "library_books"
    __table_args__ = (UniqueConstraint("tenant_id","accession_no", name="uq_library_book_accession"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    tenant_id: Mapped[int] = mapped_column(index=True)
    campus_id: Mapped[int] = mapped_column(default=1, index=True)
    accession_no: Mapped[str] = mapped_column(String(80))
    isbn: Mapped[str | None] = mapped_column(String(30), nullable=True)
    title: Mapped[str] = mapped_column(String(200))
    author: Mapped[str] = mapped_column(String(160), default="")
    category: Mapped[str] = mapped_column(String(100), default="")
    resource_type: Mapped[str] = mapped_column(String(40), default="Book")
    publisher: Mapped[str] = mapped_column(String(160), default="")
    edition: Mapped[str] = mapped_column(String(60), default="")
    publication_year: Mapped[int | None] = mapped_column(nullable=True)
    language: Mapped[str] = mapped_column(String(60), default="")
    shelf_location: Mapped[str] = mapped_column(String(80), default="")
    academic_unit_id: Mapped[int | None] = mapped_column(ForeignKey("academic_units.id"), nullable=True, index=True)
    status: Mapped[str] = mapped_column(String(30), default="Available")

class LibraryLoan(Base):
    __tablename__ = "library_loans"
    id: Mapped[int] = mapped_column(primary_key=True)
    tenant_id: Mapped[int] = mapped_column(index=True)
    campus_id: Mapped[int] = mapped_column(default=1, index=True)
    book_id: Mapped[int] = mapped_column(ForeignKey("library_books.id"), index=True)
    borrower_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    issued_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)
    due_at: Mapped[dt.datetime] = mapped_column(DateTime)
    returned_at: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)
    fine_amount: Mapped[float] = mapped_column(Numeric(12,2), default=0)
    fine_per_day: Mapped[float] = mapped_column(Numeric(12,2), default=0)
    return_condition: Mapped[str] = mapped_column(String(30), default="")
    fine_status: Mapped[str] = mapped_column(String(30), default="Unpaid")
    status: Mapped[str] = mapped_column(String(30), default="Issued")

class TransportRoute(Base):
    __tablename__ = "transport_routes"
    id: Mapped[int] = mapped_column(primary_key=True)
    tenant_id: Mapped[int] = mapped_column(index=True)
    campus_id: Mapped[int] = mapped_column(default=1, index=True)
    name: Mapped[str] = mapped_column(String(120))
    code: Mapped[str] = mapped_column(String(50))
    status: Mapped[str] = mapped_column(String(30), default="Active")

class TransportVehicle(Base):
    __tablename__ = "transport_vehicles"
    id: Mapped[int] = mapped_column(primary_key=True)
    tenant_id: Mapped[int] = mapped_column(index=True)
    campus_id: Mapped[int] = mapped_column(default=1, index=True)
    vehicle_number: Mapped[str] = mapped_column(String(60))
    label: Mapped[str] = mapped_column(String(120), default="")
    status: Mapped[str] = mapped_column(String(30), default="Active")

class TransportStop(Base):
    __tablename__ = "transport_stops"
    id: Mapped[int] = mapped_column(primary_key=True)
    tenant_id: Mapped[int] = mapped_column(index=True)
    route_id: Mapped[int] = mapped_column(ForeignKey("transport_routes.id"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    stop_order: Mapped[int] = mapped_column(default=0)

class StudentTransportAllocation(Base):
    __tablename__ = "student_transport_allocations"
    __table_args__ = (UniqueConstraint("tenant_id","student_user_id", name="uq_student_transport_allocation"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    tenant_id: Mapped[int] = mapped_column(index=True)
    campus_id: Mapped[int] = mapped_column(default=1, index=True)
    student_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    route_id: Mapped[int] = mapped_column(ForeignKey("transport_routes.id"), index=True)
    vehicle_id: Mapped[int | None] = mapped_column(ForeignKey("transport_vehicles.id"), nullable=True, index=True)
    stop_id: Mapped[int] = mapped_column(ForeignKey("transport_stops.id"), index=True)
    pickup_time: Mapped[str] = mapped_column(String(10), default="")
    drop_time: Mapped[str] = mapped_column(String(10), default="")
    status: Mapped[str] = mapped_column(String(30), default="Active")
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
