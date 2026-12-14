import pytest
from fastapi import HTTPException
from app.role_workflows import validate_operation

@pytest.mark.parametrize("kind,data", [
    ("HOSTEL", {"building":"A","room":"101","bed":"1"}),
    ("ASSET", {"asset_code":"A1","category":"IT","condition":"Good","quantity":1}),
    ("VISITOR", {"visitor_name":"Visitor","purpose":"Meeting","host":"Office","check_in":"2026-12-07T10:00"}),
    ("HEALTH", {"visit_date":"2026-12-07","symptoms":"Cough","care":"Rest","follow_up":"2026-12-08"}),
])
def test_valid_operation(kind,data):
    validate_operation(kind,data)

@pytest.mark.parametrize("kind,data", [
    ("HOSTEL", {"building":"A","room":"101"}),
    ("ASSET", {"asset_code":"A1","category":"IT","condition":"Good","quantity":0}),
    ("ASSET", {"asset_code":"A1","category":"IT","condition":"Good","quantity":True}),
    ("VISITOR", {"visitor_name":"Visitor","purpose":"Meeting","host":"Office","check_in":"invalid"}),
    ("HEALTH", {"visit_date":"2026-12-07","symptoms":"Cough","care":"Rest","follow_up":"2026-12-06"}),
])
def test_invalid_operation(kind,data):
    with pytest.raises(HTTPException) as exc:
        validate_operation(kind,data)
    assert exc.value.status_code == 422
