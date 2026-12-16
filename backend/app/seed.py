from sqlalchemy import select
from sqlalchemy.orm import Session
from .models import Campus, Institution, User, ParentStudentLink, Record, StudentLocation
from .security import hash_password

DEMO_PASSWORD = "Password@123"

DEMO_USERS = [
    ("admin@gaintacademy.com","GAINT Administrator","Institution Admin"),
    ("teacher@gaintacademy.com","Demo Teacher","Teacher"),
    ("student@gaintacademy.com","Demo Student","Student"),
    ("parent@gaintacademy.com","Demo Parent","Parent / Guardian"),
    ("accounts@gaintacademy.com","Accounts Manager","Accounts"),
    ("hr@gaintacademy.com","HR Manager","HR"),
    ("campus@gaintacademy.com","Campus Administrator","Campus Admin"),
    ("auditor@gaintacademy.com","System Auditor","Auditor"),
]

DEMO_TENANTS = [
    (1, "GAINT Demo University", "University", "2026-27", "University Main Campus"),
    (2, "GAINT School", "School", "2026-27", "School Main Campus"),
    (3, "GAINT College", "College", "2026-27", "College Main Campus"),
]

_ROLE_ACCOUNTS = [
    ("admin", "Administrator", "Institution Admin"),
    ("teacher", "Teacher", "Teacher"),
    ("student", "Student", "Student"),
    ("parent", "Parent", "Parent / Guardian"),
    ("accounts", "Accounts Manager", "Accounts"),
    ("hr", "HR Manager", "HR"),
    ("campus", "Campus Administrator", "Campus Admin"),
    ("auditor", "System Auditor", "Auditor"),
]

DEMO_ACCOUNTS = [
    (email, name, role, 1)
    for email, name, role in DEMO_USERS
] + [
    (f"{prefix}.{account}@gaintacademy.com", f"{label} {name}", role, tenant_id)
    for tenant_id, label, prefix in ((2, "School", "school"), (3, "College", "college"))
    for account, name, role in _ROLE_ACCOUNTS
]

def seed(db: Session):
    for tenant_id, name, kind, academic_year, campus_name in DEMO_TENANTS:
        if not db.get(Institution, tenant_id):
            db.add(Institution(
                id=tenant_id,
                name=name,
                kind=kind,
                academic_year=academic_year,
                address="",
            ))
        campus = db.scalar(select(Campus).where(
            Campus.tenant_id == tenant_id,
            Campus.campus_code == 1,
        ))
        if not campus:
            db.add(Campus(tenant_id=tenant_id, campus_code=1, name=campus_name))

    for email,name,role,tenant_id in DEMO_ACCOUNTS:
        user = db.scalar(select(User).where(User.email == email))
        if not user:
            db.add(User(
                email=email,name=name,role=role,
                password_hash=hash_password(DEMO_PASSWORD),
                tenant_id=tenant_id,campus_id=1,is_active=True
            ))
    db.commit()

    for tenant_id, prefix in ((1, ""), (2, "school."), (3, "college.")):
        parent = db.scalar(select(User).where(User.email==f"{prefix}parent@gaintacademy.com"))
        student = db.scalar(select(User).where(User.email==f"{prefix}student@gaintacademy.com"))
        link = db.scalar(select(ParentStudentLink).where(
            ParentStudentLink.parent_user_id==parent.id,
            ParentStudentLink.student_user_id==student.id
        ))
        if not link:
            db.add(ParentStudentLink(
                parent_user_id=parent.id,
                student_user_id=student.id,
                relationship="Parent",
                tenant_id=tenant_id,
            ))
    db.commit()

    for tenant_id, _, _, _, _ in DEMO_TENANTS:
        if not db.scalar(select(Record.id).where(Record.tenant_id == tenant_id).limit(1)):
            data = {
                "Students":["Aarav Sharma","Diya Reddy","Arjun Kumar"],
                "Staff":["Ananya Rao","Rahul Verma"],
                "Transport":["Route A1","Route B2"],
                "Library":["Clean Code","Database Systems"],
                "Admissions":["2026-27 Intake"],
                "Inventory":["Projectors","Tablets"],
            }
            for mod,names in data.items():
                for i,n in enumerate(names):
                    db.add(Record(
                        tenant_id=tenant_id,campus_id=1,module=mod,name=n,
                        code=f"{mod[:3].upper()}-{1001+i}",
                        category="General",status="Active"
                    ))
    db.commit()

    for tenant_id, prefix in ((1, ""), (2, "school."), (3, "college.")):
        student = db.scalar(select(User).where(User.email==f"{prefix}student@gaintacademy.com"))
        if not db.scalar(select(StudentLocation.id).where(StudentLocation.student_user_id==student.id).limit(1)):
            db.add(StudentLocation(
                student_user_id=student.id,
                tenant_id=tenant_id,campus_id=1,
                latitude=16.5062,longitude=80.6480,accuracy=8.5,
                source="DEMO",tracking_context="TRANSPORT",status="ACTIVE",
            ))
    db.commit()
