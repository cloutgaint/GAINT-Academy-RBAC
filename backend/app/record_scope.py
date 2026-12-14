from sqlalchemy import select
from .models import Record, RecordScope, ParentStudentLink, User
from .rbac import can

def scoped_records(user):
    st=select(Record).where(Record.tenant_id==user.tenant_id)
    if user.role=="Institution Admin":return st
    if user.role=="Auditor":return st.where(Record.module.in_(["Compliance","Exception Reports","Evidence","Export Reports"]))
    st=st.where(Record.campus_id==user.campus_id)
    if user.role=="Campus Admin":return st
    if user.role=="Parent / Guardian":
        owners=select(ParentStudentLink.student_user_id).join(User,User.id==ParentStudentLink.student_user_id).where(ParentStudentLink.parent_user_id==user.id,ParentStudentLink.tenant_id==user.tenant_id,User.tenant_id==user.tenant_id,User.role=="Student",User.is_active.is_(True))
        return st.where(Record.id.in_(select(RecordScope.record_id).where(RecordScope.tenant_id==user.tenant_id,RecordScope.owner_id.in_(owners))))
    return st.where(Record.id.in_(select(RecordScope.record_id).where(RecordScope.tenant_id==user.tenant_id,RecordScope.owner_id==user.id)))
