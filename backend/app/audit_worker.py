"""Periodic audit sealing and optional S3 Object Lock archive.
Run as a separate worker, not inside API request processes.
"""
import os
import json
import logging
import time
from types import SimpleNamespace
from sqlalchemy import select, text
from .database import SessionLocal
from .models import Audit
from .compliance import integrity, AuditSeal

log=logging.getLogger(__name__)

def archive(db, tenant, result):
    bucket=os.getenv("AUDIT_ARCHIVE_BUCKET")
    if not bucket:return False
    import boto3
    from datetime import datetime, timezone, timedelta
    from hashlib import sha256
    from botocore.exceptions import ClientError
    client=boto3.client("s3")
    if client.get_object_lock_configuration(Bucket=bucket)["ObjectLockConfiguration"]["ObjectLockEnabled"]!="Enabled":
        raise RuntimeError("Object Lock required")
    events=db.execute(select(Audit,AuditSeal.digest).join(AuditSeal,(AuditSeal.audit_id==Audit.id)&(AuditSeal.tenant_id==Audit.tenant_id)).where(Audit.tenant_id==tenant).order_by(Audit.id)).all()
    if not events:return False
    payload=json.dumps({"tenant":tenant,"events":[{"id":x.id,"actor":x.actor,"action":x.action,"resource":x.resource,"details":x.details,"created_at":x.created_at.isoformat(),"digest":digest} for x,digest in events]},ensure_ascii=False,separators=(",",":")).encode()
    key=f"audit/{tenant}/{events[-1][0].id}-{sha256(payload).hexdigest()}.json"
    days=int(os.getenv("AUDIT_ARCHIVE_RETENTION_DAYS","365"))
    if days<1:raise ValueError("Retention must be positive")
    try:
        client.put_object(Bucket=bucket,Key=key,Body=payload,ContentType="application/json",IfNoneMatch="*",ObjectLockMode="COMPLIANCE",ObjectLockRetainUntilDate=datetime.now(timezone.utc)+timedelta(days=days),ChecksumAlgorithm="SHA256",ServerSideEncryption="AES256")
    except ClientError as exc:
        if exc.response.get("ResponseMetadata",{}).get("HTTPStatusCode")!=412:raise
    return True

def run_once(factory=SessionLocal, archiver=archive):
    with factory() as db:
        tenants=list(db.scalars(select(Audit.tenant_id).distinct()))
    results={}
    for tenant in tenants:
        with factory() as db:
            if db.bind.dialect.name=="postgresql":
                db.execute(text("SELECT pg_advisory_xact_lock(74135,:tenant)"),{"tenant":tenant})
            result=integrity(db,SimpleNamespace(tenant_id=tenant),True)
            if not result["valid"]:raise RuntimeError(f"Audit integrity mismatch for tenant {tenant}")
            result["archived"]=archiver(db,tenant,result)
            results[tenant]=result
    return results

def main():
    import argparse
    parser=argparse.ArgumentParser()
    parser.add_argument("--once",action="store_true")
    args=parser.parse_args()
    logging.basicConfig(level=logging.INFO)
    while True:
        try:
            result=run_once()
            log.info("Audit sealing cycle completed for %s tenants",len(result))
        except Exception:
            log.exception("Audit sealing cycle failed")
            if args.once:raise
        if args.once:return
        time.sleep(max(10,int(os.getenv("AUDIT_SEAL_INTERVAL_SECONDS","60"))))

if __name__=="__main__":main()
