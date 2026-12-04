# Phases 08–11 — role-wise ERP implementation

Last verified: 2026-12-04

## Institution Admin

All previously partial or pending Phase 08 functions now have dedicated,
tenant-scoped workflows:

- Fee invoices, manual receipts, Razorpay sandbox orders, signed capture
  webhooks, settlement idempotency, and student/guardian payment UI.
- Library catalogue, issue, return, borrower privacy, and due dates.
- Institution notices and private role messaging.
- LMS materials with group scope, URL metadata, and authenticated file upload /
  download for PDF, MP4, MP3, PNG, JPEG, and text files up to 10 MB.
- Transport route/status/location records.
- Events with teacher proposals and administrator approval.
- Grievance review and resolution.
- Hostel allocations, inventory/assets, visitors, and student health records.
- Advanced institution reports with role, workflow-kind, and status counts plus
  CSV export.

The remaining academic gaps are also implemented: subject/course edit and
safe delete, semester allocation removal, student-course curriculum mapping,
subject-specific teacher allocation, timetable edit/delete with conflict
checks, academic terms, configurable grading bands, term-filtered report cards,
and automatic `Excused` attendance when an approved student leave covers the
attendance date.

## Teacher

- Group-scoped learning-material upload and student download.
- Private teacher notes attached to a student.
- Teacher-to-student/guardian private messages.
- Parent-teacher meeting proposals and decisions.
- Teacher event proposals.
- Subject-specific group allocations.
- Online examination authoring with validated questions, choices, correct
  answers, publication, and scoped visibility.

## Student

- Editable student profile with contact, address, emergency, date-of-birth,
  and blood-group fields.
- Course/semester curriculum visibility.
- Online examination attempts with one-attempt enforcement, hidden answer
  keys, and server-side scoring.
- Learning-material download.
- Transport updates and approved events.
- Grievance submission and status tracking.
- Secure online fee checkout initiation and verified-webhook settlement.

## Parent / Guardian

- Linked-child scoped academic/finance/safety behavior remains enforced.
- Private teacher messaging.
- Parent-teacher meeting requests and teacher approval/rejection.
- Grievance submission and status tracking.
- Event and transport visibility.
- Notification inbox, device-token registration/removal, and provider delivery
  adapter.
- Secure online fee checkout for linked children only.

## Workflow security

Every workflow row carries tenant, campus, creator, recipient, subject student,
and optional academic-group scope. Role-specific query filters prevent other
tenants, unrelated students, guardians, and teachers from viewing records.
Health, teacher-note, message, grievance, PTM, exam, and attachment downloads
use the same server-side scope checks; UI hiding is not treated as security.

New operations are registered in the central permission registry and exercised
by the complete route/role matrix. Every state change writes an audit event.

## Verification

- Complete backend suite: `380 passed, 1 skipped` after the final attachment
  and push-delivery additions.
- Phase 08–11 workflow tests cover all four roles, operational domains, online
  exam scoring, grievance resolution, profiles, messaging, PTM, notifications,
  push registration, material upload/download, and tenant/group scoping.
- Expanded academic tests cover master edit/delete, curriculum mapping,
  teacher-subject assignment, timetable edit/delete, term grading, and approved
  leave attendance reconciliation.
- Web production build and existing web tests pass.

Run `bash scripts/phase08-11-check.sh` to repeat the source, API, security, and
web acceptance checks.

## Deployment configuration

The code paths are complete, but external services still require deployment
credentials:

- Razorpay test credentials and webhook secret for sandbox payments; production
  keys require finance/security approval.
- `PUSH_PROVIDER_URL` and optional bearer token for the approved FCM/APNs/Expo
  gateway. When delivery is disabled, notifications remain safely queued in the
  application and device registrations are retained.
- HTTPS object/database capacity review before storing production learning
  videos; the built-in 10 MB database attachment path is intended for bounded
  institutional materials.

These are operational configuration gates, not missing application workflows.
