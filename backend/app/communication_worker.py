"""Single supervised delivery worker. No credentials are stored in source."""
import os,time,smtplib,logging
from datetime import timedelta
from email.message import EmailMessage
from sqlalchemy import select,or_
from .database import SessionLocal
from .communication import Message,Delivery,Preference,DeliveryRetry,now
from .models import User,PushSubscription
def deliver(db,d,m,u):
    if d.channel=="app":return
    p=db.scalar(select(Preference).where(Preference.tenant_id==d.tenant_id,Preference.user_id==u.id))
    if not p or not getattr(p,d.channel):return "Skipped"
    # External alerts deliberately omit private message content.
    subject="GAINT Academy notification"
    body="You have a new message. Sign in to GAINT Academy to view it."
    if d.channel=="email":
        host=os.environ["COMM_SMTP_HOST"]
        msg=EmailMessage();msg["Subject"]=subject;msg["From"]=os.environ["COMM_SMTP_FROM"];msg["To"]=u.email;msg.set_content(body)
        with smtplib.SMTP_SSL(host,int(os.getenv("COMM_SMTP_PORT","465")),timeout=15) as smtp:
            smtp.login(os.environ["COMM_SMTP_USER"],os.environ["COMM_SMTP_PASSWORD"]);smtp.send_message(msg)
    elif d.channel=="push":
        import firebase_admin
        from firebase_admin import messaging
        if not firebase_admin._apps:firebase_admin.initialize_app()
        tokens=list(db.scalars(select(PushSubscription.device_token).where(PushSubscription.tenant_id==d.tenant_id,PushSubscription.user_id==u.id,PushSubscription.active.is_(True),PushSubscription.platform=="android")))
        if not tokens:return "Skipped"
        submitted=False
        for token in tokens:
            try:
                messaging.send(messaging.Message(token=token,notification=messaging.Notification(title=subject,body=body),data={"target":"inbox","tenant_id":str(d.tenant_id),"user_id":str(u.id)}))
                submitted=True
            except messaging.UnregisteredError:
                for subscription in db.scalars(select(PushSubscription).where(PushSubscription.device_token==token)):
                    subscription.active=False
        if not submitted:return "Skipped"
    elif d.channel=="sms":
        # Explicitly configured, verified destination mapping; never infer phone from profile.
        import json,urllib.request
        phone=json.loads(os.environ["COMM_SMS_VERIFIED_NUMBERS"]).get(str(d.tenant_id)+":"+str(u.id))
        if not phone:return "Skipped"
        url=os.environ["COMM_SMS_ENDPOINT"]
        if not url.startswith("https://"):raise ValueError("HTTPS required")
        req=urllib.request.Request(url,data=json.dumps({"to":phone,"message":body,"entity_id":os.environ["COMM_SMS_DLT_ENTITY"],"template_id":os.environ["COMM_SMS_DLT_TEMPLATE"],"sender_id":os.environ["COMM_SMS_DLT_SENDER"],"reference":str(d.id)}).encode(),headers={"Content-Type":"application/json","Authorization":"Bearer "+os.environ["COMM_SMS_TOKEN"]})
        with urllib.request.urlopen(req,timeout=15) as r:
            if not 200<=r.status<300:raise RuntimeError("SMS rejected")
def run_once(factory=SessionLocal,provider=deliver):
    with factory() as db:
        ids=list(db.scalars(select(Delivery.id).join(Message,Message.id==Delivery.message_id).outerjoin(DeliveryRetry,DeliveryRetry.delivery_id==Delivery.id).where(Delivery.status=="Pending",Message.due<=now(),or_(DeliveryRetry.delivery_id.is_(None),DeliveryRetry.next_attempt<=now())).order_by(Delivery.id).limit(100)))
    for id in ids:
        with factory() as db:
            d=db.scalar(select(Delivery).where(Delivery.id==id,Delivery.status=="Pending").with_for_update(skip_locked=True))
            if not d:continue
            m=db.get(Message,d.message_id);u=db.get(User,d.user_id)
            if not m or not u or m.tenant_id!=d.tenant_id or u.tenant_id!=d.tenant_id or not u.is_active:d.status="Skipped"
            else:
                retry=db.get(DeliveryRetry,id)
                if retry and retry.next_attempt>now():continue
                try:d.status=provider(db,d,m,u) or "Sent"
                except Exception:
                    if not retry:
                        retry=DeliveryRetry(delivery_id=id,attempts=0,next_attempt=now());db.add(retry)
                    retry.attempts+=1
                    retry.next_attempt=now()+timedelta(seconds=60*2**(retry.attempts-1))
                    d.status="Failed" if retry.attempts>=3 else "Pending"
            db.commit()
if __name__=="__main__":
    logging.basicConfig(level=logging.INFO)
    from .identity_documents import queue_expiry_notifications
    last_scan=None
    while True:
        try:
            if last_scan!=now().date():
                with SessionLocal() as db:queue_expiry_notifications(db)
                last_scan=now().date()
        except Exception:logging.exception("Document expiry scan failed")
        try:run_once()
        except Exception:logging.exception("Communication worker failed")
        time.sleep(15)
