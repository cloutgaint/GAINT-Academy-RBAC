from app.models import RecordScope
from app.record_scope import scoped_records
from types import SimpleNamespace
def test_student_scope_requires_owner():
    sql=str(scoped_records(SimpleNamespace(id=1,tenant_id=1,campus_id=1,role="Student")))
    assert "record_scopes.owner_id" in sql and "records.tenant_id" in sql
def test_parent_scope_requires_link():
    sql=str(scoped_records(SimpleNamespace(id=1,tenant_id=1,campus_id=1,role="Parent / Guardian")))
    assert "parent_student_links.parent_user_id" in sql
