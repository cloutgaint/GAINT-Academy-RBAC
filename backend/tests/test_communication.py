from fastapi.testclient import TestClient
from app.main import app
from app.seed import DEMO_PASSWORD
from datetime import datetime,timezone,timedelta
from uuid import uuid4

def test_communication_lifecycle():
    with TestClient(app) as c:
        def login(role):
            r=c.post("/api/v1/auth/login",json={"email":role+"@gaintacademy.com","password":DEMO_PASSWORD})
            assert r.status_code==200,r.text
            return {"Authorization":"Bearer "+r.json()["access_token"]}
        admin,student,teacher=map(login,["admin","student","teacher"])
        root="/api/v1/communication"
        people=c.get(root+"/recipients",headers=admin).json()
        sid=next(x["id"] for x in people if x["role"]=="Student")
        title=uuid4().hex
        p={"title":title,"body":"Test","recipient_ids":[sid]}
        r=c.post(root+"/messages",headers=admin,json=p)
        assert r.status_code==201,r.text
        mid=r.json()["id"]
        assert any(x["id"]==mid for x in c.get(root+"/inbox",headers=student).json())
        assert not any(x["id"]==mid for x in c.get(root+"/inbox",headers=teacher).json())
        assert c.put(root+f"/inbox/{mid}/read",headers=teacher).status_code==404
        assert c.put(root+f"/inbox/{mid}/read",headers=student).status_code==200
        assert c.post(root+"/messages",headers=student,json=p).status_code==403
        assert c.post(root+"/messages",headers=teacher,json={**p,"roles":["Student"]}).status_code==403
        r=c.post(root+"/messages",headers=admin,json={**p,"scheduled_at":(datetime.now(timezone.utc)+timedelta(days=1)).isoformat()})
        assert r.status_code==201,r.text
        assert not any(x["id"]==r.json()["id"] for x in c.get(root+"/inbox",headers=student).json())
        assert c.put(root+"/preferences",headers=student,json={"email":True}).status_code==200
        assert c.get(root+"/preferences",headers=student).json()["email"]
        r=c.post(root+"/messages",headers=admin,json={**p,"channels":["email"]})
        assert r.status_code==201,r.text
        from app.communication_worker import run_once
        from app.database import SessionLocal
        run_once(SessionLocal,lambda db,d,m,u: "Sent")
        sent=c.get(root+"/sent",headers=admin).json()
        assert any(x["id"]==r.json()["id"] and {"channel":"email","status":"Sent"} in x["delivery"] for x in sent)

def test_retry_backoff_and_limit():
    from sqlalchemy import create_engine,select
    from sqlalchemy.orm import sessionmaker
    from app.database import Base
    from app.models import User
    from app.communication import Message,Delivery,DeliveryRetry,now
    from app.communication_worker import run_once
    engine=create_engine("sqlite://")
    Base.metadata.create_all(engine)
    factory=sessionmaker(bind=engine)
    with factory() as db:
        u=User(name="Retry",email="retry@example.test",role="Student",password_hash="unused",tenant_id=1,campus_id=1,is_active=True)
        db.add(u);db.flush()
        m=Message(tenant_id=1,sender_id=u.id,title="Retry",body="Test",due=now());db.add(m);db.flush()
        d=Delivery(tenant_id=1,message_id=m.id,user_id=u.id,channel="email");db.add(d);db.flush();did=d.id;db.commit()
    calls=[]
    def fail(*args):
        calls.append(1);raise RuntimeError("provider unavailable")
    run_once(factory,fail);run_once(factory,fail)
    assert len(calls)==1
    for _ in range(2):
        with factory() as db:
            db.get(DeliveryRetry,did).next_attempt=now()-timedelta(seconds=1);db.commit()
        run_once(factory,fail)
    with factory() as db:
        assert db.get(Delivery,did).status=="Failed"
        assert db.get(DeliveryRetry,did).attempts==3
    engine.dispose()


from test_academic_workflows import scenario,PASSWORD

def test_communication_tenant_scope(scenario):
    _,_,users,tag=scenario
    root="/api/v1/communication"
    with TestClient(app) as c:
        def auth(key):
            r=c.post("/api/v1/auth/login",json={"email":users[key][1],"password":PASSWORD})
            assert r.status_code==200
            return {"Authorization":"Bearer "+r.json()["access_token"]}
        admin,student,outsider=map(auth,["admin","student","outsider"])
        payload={"title":tag,"body":"Private","recipient_ids":[users["student"][0]]}
        r=c.post(root+"/messages",headers=admin,json=payload)
        assert r.status_code==201,r.text
        mid=r.json()["id"]
        assert c.post(root+"/messages",headers=outsider,json=payload).status_code==422
        assert not any(x["id"]==mid for x in c.get(root+"/inbox",headers=outsider).json())
        assert not any(x["id"]==mid for x in c.get(root+"/sent",headers=outsider).json())
        assert c.put(root+f"/inbox/{mid}/read",headers=outsider).status_code==404
        assert any(x["id"]==mid for x in c.get(root+"/inbox",headers=student).json())

def test_callback_signature(monkeypatch):
    import time,json,hmac,hashlib
    monkeypatch.setenv("COMM_SMS_CALLBACK_SECRET","local-test-only")
    raw=json.dumps({"delivery_id":-1,"status":"Delivered","event_id":"test"}).encode()
    ts=str(int(time.time()))
    sig=hmac.new(b"local-test-only",ts.encode()+b"."+raw,hashlib.sha256).hexdigest()
    with TestClient(app) as c:
        path="/api/v1/communication/callbacks/sms"
        assert c.post(path,content=raw,headers={"X-Timestamp":ts,"X-Signature":"bad"}).status_code==401
        assert c.post(path,content=raw,headers={"X-Timestamp":ts,"X-Signature":sig}).status_code==404

def test_push_provider_payload_and_invalid_token_cleanup(monkeypatch):
    """Provider adapter contract; real FCM/device receipt remains a separate gate."""
    import sys
    from types import SimpleNamespace
    from app.communication_worker import deliver
    from sqlalchemy import create_engine, select
    from sqlalchemy.orm import Session
    from app.database import Base
    from app.models import PushSubscription
    from app.communication import Preference

    class UnregisteredError(Exception):
        pass

    submitted = []
    def send(message):
        submitted.append(message)
        if message.token == "expired-token":
            raise UnregisteredError()

    messaging = SimpleNamespace(UnregisteredError=UnregisteredError, send=send,
        Message=lambda **kw: SimpleNamespace(**kw), Notification=lambda **kw: SimpleNamespace(**kw))
    monkeypatch.setitem(sys.modules, "firebase_admin", SimpleNamespace(_apps=[True], messaging=messaging))
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        db.add(Preference(tenant_id=1, user_id=7, push=True))
        for tid, uid, token in [(1, 7, "valid-token"), (1, 7, "expired-token"), (2, 7, "other-tenant-token"), (1, 8, "other-user-token")]:
            db.add(PushSubscription(tenant_id=tid, user_id=uid, device_token=token, platform="android", active=True))
        db.commit()
        result = deliver(db, SimpleNamespace(channel="push", tenant_id=1), SimpleNamespace(body="Private content"), SimpleNamespace(id=7))
        assert result is None
        assert {m.token for m in submitted} == {"valid-token", "expired-token"}
        assert submitted[0].data == {"target": "inbox", "tenant_id": "1", "user_id": "7"}
        assert "Private content" not in submitted[0].notification.body
        assert not db.scalar(select(PushSubscription).where(PushSubscription.device_token == "expired-token")).active
        assert db.scalar(select(PushSubscription).where(PushSubscription.device_token == "valid-token")).active
    engine.dispose()


def test_birthday_scheduler_private_and_idempotent():
    from datetime import date
    from sqlalchemy import create_engine, select
    from sqlalchemy.orm import Session
    from app.database import Base
    from app.models import User, StudentProfile, Audit
    from app.communication import Message, Delivery, Preference
    from app.communication_worker import queue_birthday_notifications
    engine=create_engine("sqlite://")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        ids=[]
        for i,(tenant,profile_tenant,birth,active) in enumerate([
            (1,1,"2010-12-09",True),(2,2,"2011-12-09",True),
            (1,2,"2010-12-09",True),(1,1,"2010-12-10",True),
            (1,1,"2010-12-09",False),(1,1,"invalid-12-09",True)
        ]):
            u=User(name=f"Student {i}",email=f"birthday-{i}@example.test",role="Student",password_hash="unused",tenant_id=tenant,campus_id=1,is_active=active)
            db.add(u);db.flush();ids.append(u.id)
            db.add(StudentProfile(user_id=u.id,tenant_id=profile_tenant,date_of_birth=birth))
        db.add(Preference(tenant_id=1,user_id=ids[0],push=True))
        db.commit()
        day=date(2026,12,9)
        assert queue_birthday_notifications(db,day)==2
        assert queue_birthday_notifications(db,day)==0
        deliveries=list(db.scalars(select(Delivery)))
        assert {(d.tenant_id,d.user_id,d.channel) for d in deliveries}=={(1,ids[0],"app"),(1,ids[0],"push"),(2,ids[1],"app")}
        assert len(list(db.scalars(select(Message))))==2
        assert len(list(db.scalars(select(Audit).where(Audit.action=="BIRTHDAY_GREETING"))))==2
        assert queue_birthday_notifications(db,date(2027,12,9))==2
    engine.dispose()


def test_institution_birthday_timezone(monkeypatch):
    from app.communication_worker import institution_day
    from datetime import date
    monkeypatch.setenv("COMM_INSTITUTION_TIMEZONES",'{"1":"Asia/Kolkata","2":"America/Los_Angeles"}')
    instant=datetime(2026,12,10,1,tzinfo=timezone.utc)
    assert institution_day(1,instant)==date(2026,12,10)
    assert institution_day(2,instant)==date(2026,12,9)
