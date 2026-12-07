from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.orm.exc import StaleDataError
import pytest
from app.models import AttendanceEntry

def test_orm_attendance_revision_rejects_stale_writer():
    engine=create_engine("sqlite://")
    AttendanceEntry.__table__.create(engine)
    try:
        with Session(engine) as db:
            db.add(AttendanceEntry(tenant_id=1,group_id=1,student_id=1,day="2020-01-01",status="Present"))
            db.commit()
        with Session(engine) as first, Session(engine) as second:
            a=first.scalar(select(AttendanceEntry))
            b=second.scalar(select(AttendanceEntry))
            a.status="Absent"
            first.commit()
            b.status="Late"
            with pytest.raises(StaleDataError):
                second.commit()
            second.rollback()
        with Session(engine) as db:
            row=db.scalar(select(AttendanceEntry))
            assert row.status=="Absent" and row.revision==2
    finally:
        engine.dispose()
