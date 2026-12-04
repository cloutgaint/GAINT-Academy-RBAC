from sqlalchemy import String, Text, ForeignKey, UniqueConstraint, LargeBinary
from sqlalchemy.orm import Mapped, mapped_column
from .database import Base

class HRMaster(Base):
    __tablename__="hr_masters"
    __table_args__=(UniqueConstraint("tenant_id","kind","code"),)
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    kind:Mapped[str]=mapped_column(String(20))
    code:Mapped[str]=mapped_column(String(40))
    name:Mapped[str]=mapped_column(String(120))
    start_time:Mapped[str]=mapped_column(String(5),default="")
    end_time:Mapped[str]=mapped_column(String(5),default="")

class Employee(Base):
    __tablename__="hr_employees"
    __table_args__=(UniqueConstraint("tenant_id","code"),UniqueConstraint("tenant_id","user_id"))
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    user_id:Mapped[int]=mapped_column(ForeignKey("users.id"))
    code:Mapped[str]=mapped_column(String(40))
    department_id:Mapped[int]=mapped_column(ForeignKey("hr_masters.id"))
    designation_id:Mapped[int]=mapped_column(ForeignKey("hr_masters.id"))
    shift_id:Mapped[int]=mapped_column(ForeignKey("hr_masters.id"))
    joined:Mapped[str]=mapped_column(String(10))
    active:Mapped[bool]=mapped_column(default=True)

class StaffAttendance(Base):
    __tablename__="hr_attendance"
    __table_args__=(UniqueConstraint("tenant_id","employee_id","day"),)
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    employee_id:Mapped[int]=mapped_column(ForeignKey("hr_employees.id"))
    day:Mapped[str]=mapped_column(String(10))
    status:Mapped[str]=mapped_column(String(20))
    check_in:Mapped[str]=mapped_column(String(5),default="")
    check_out:Mapped[str]=mapped_column(String(5),default="")

class LeaveAllowance(Base):
    __tablename__="hr_leave_allowances"
    __table_args__=(UniqueConstraint("tenant_id","employee_id","year"),)
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    employee_id:Mapped[int]=mapped_column(ForeignKey("hr_employees.id"))
    year:Mapped[int]
    days:Mapped[int]

class Salary(Base):
    __tablename__="hr_salaries"
    __table_args__=(UniqueConstraint("tenant_id","employee_id","effective_month"),)
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    employee_id:Mapped[int]=mapped_column(ForeignKey("hr_employees.id"))
    effective_month:Mapped[str]=mapped_column(String(7))
    basic_paise:Mapped[int]
    allowance_paise:Mapped[int]
    deduction_paise:Mapped[int]

class Payroll(Base):
    __tablename__="hr_payroll"
    __table_args__=(UniqueConstraint("tenant_id","employee_id","month"),)
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    employee_id:Mapped[int]=mapped_column(ForeignKey("hr_employees.id"))
    month:Mapped[str]=mapped_column(String(7))
    basic_paise:Mapped[int]
    allowance_paise:Mapped[int]
    deduction_paise:Mapped[int]
    net_paise:Mapped[int]
    status:Mapped[str]=mapped_column(String(20),default="Draft")
    created_by:Mapped[int]
    reference:Mapped[str]=mapped_column(String(120),default="")

class EmployeeDocument(Base):
    __tablename__="hr_documents"
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    employee_id:Mapped[int]=mapped_column(ForeignKey("hr_employees.id"))
    name:Mapped[str]=mapped_column(String(120))
    content:Mapped[bytes]=mapped_column(LargeBinary)

class Candidate(Base):
    __tablename__="hr_candidates"
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    name:Mapped[str]=mapped_column(String(120))
    email:Mapped[str]=mapped_column(String(180))
    position:Mapped[str]=mapped_column(String(120))
    status:Mapped[str]=mapped_column(String(20),default="Applied")

class Evaluation(Base):
    __tablename__="hr_evaluations"
    __table_args__=(UniqueConstraint("tenant_id","employee_id","period"),)
    id:Mapped[int]=mapped_column(primary_key=True)
    tenant_id:Mapped[int]=mapped_column(index=True)
    employee_id:Mapped[int]=mapped_column(ForeignKey("hr_employees.id"))
    period:Mapped[str]=mapped_column(String(40))
    score:Mapped[int]
    feedback:Mapped[str]=mapped_column(Text)
    reviewer_id:Mapped[int]
