"""Real API/database acceptance for replay receipts and stale offline attendance."""
from datetime import date
from uuid import uuid4
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import SessionLocal
from app.models import AttendanceEntry, Audit, AcademicAllocation
from sqlalchemy import select, func, delete
from test_academic_workflows import scenario, PASSWORD


def headers(client, users, role, key=None):
    response=client.post('/api/v1/auth/login',json={'email':users[role][1],'password':PASSWORD})
    assert response.status_code==200,response.text
    result={'Authorization':'Bearer '+response.json()['access_token']}
    if key:result['Idempotency-Key']=key
    return result


def test_attendance_replay_receipt_preserves_newer_mark_and_rejects_key_reuse(scenario):
    call,gid,users,_=scenario
    path=f'/api/v1/academic/groups/{gid}/attendance'
    payload={'student_id':users['student'][0],'day':date.today().isoformat(),'status':'Present','expected_status':None}
    with TestClient(app) as client:
        auth=headers(client,users,'teacher',str(uuid4()))
        first=client.post(path,headers=auth,json=payload)
        assert first.status_code==200,first.text
        # A later authorized edit must survive a retry after a lost response.
        call('POST',f'/groups/{gid}/attendance',body={**payload,'status':'Absent','expected_status':first.json()['status']})
        replay=client.post(path,headers=auth,json=payload)
        assert replay.status_code==200 and replay.json()==first.json()
        assert client.post(path,headers=auth,json={**payload,'status':'Late'}).status_code==409
    with SessionLocal() as db:
        row=db.scalar(select(AttendanceEntry).where(AttendanceEntry.group_id==gid))
        assert row.status=='Absent'
        assert db.scalar(select(func.count()).select_from(Audit).where(Audit.action=='ATTENDANCE_SAVE',Audit.resource==str(gid)))==2


def test_stale_offline_mark_requires_review_and_missing_baseline_is_rejected(scenario):
    call,gid,users,_=scenario
    payload={'student_id':users['student'][0],'day':date.today().isoformat(),'status':'Absent'}
    call('POST',f'/groups/{gid}/attendance',body=payload)
    with TestClient(app) as client:
        auth=headers(client,users,'teacher',str(uuid4()))
        path=f'/api/v1/academic/groups/{gid}/attendance'
        assert client.post(path,headers=auth,json=payload).status_code==422
        assert client.post(path,headers=auth,json={**payload,'status':'Present','expected_status':None}).status_code==409


@pytest.mark.parametrize('role,status',[('student',403),('parent',403),('accounts',403),('outsider',404)])
def test_offline_replay_still_requires_role_and_tenant_access(scenario,role,status):
    _,gid,users,_=scenario
    with TestClient(app) as client:
        response=client.post(f'/api/v1/academic/groups/{gid}/attendance',headers=headers(client,users,role,str(uuid4())),json={'student_id':users['student'][0],'day':date.today().isoformat(),'status':'Present','expected_status':None})
        assert response.status_code==status,response.text


def test_receipt_cannot_bypass_revoked_teacher_allocation(scenario):
    _,gid,users,_=scenario
    payload={'student_id':users['student'][0],'day':date.today().isoformat(),'status':'Present','expected_status':None}
    with TestClient(app) as client:
        auth=headers(client,users,'teacher',str(uuid4()))
        path=f'/api/v1/academic/groups/{gid}/attendance'
        assert client.post(path,headers=auth,json=payload).status_code==200
        with SessionLocal() as db:
            db.execute(delete(AcademicAllocation).where(AcademicAllocation.group_id==gid,AcademicAllocation.user_id==users['teacher'][0]));db.commit()
        assert client.post(path,headers=auth,json=payload).status_code==404
