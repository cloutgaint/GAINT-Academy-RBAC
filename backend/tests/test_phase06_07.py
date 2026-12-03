from app.rbac import ROLE_MENUS, can
from app.models import Institution, Campus
def test_all_roles_have_dashboard():
    assert len(ROLE_MENUS)==8
    for role in ROLE_MENUS:
        assert can(role,"Dashboard","view")
        assert not can(role,"unknown module","view")
def test_auditor_read_only():
    for page in ROLE_MENUS["Auditor"]:
        for action in ("create","update","delete","approve","pay","manage_users"):
            assert not can("Auditor",page,action)
def test_institution_schema():
    assert Institution.__table__.name=="institutions"
    assert Campus.__table__.name=="campuses"
