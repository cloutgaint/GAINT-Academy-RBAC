"""Explicitly scheduled retention job; no server activation by import."""
from datetime import timedelta
from sqlalchemy import delete
from .database import SessionLocal
from .transport import Position,Crossing,now
from .models import StudentLocation
def run_once():
    with SessionLocal() as db:
        cutoff=now()-timedelta(days=7)
        for model in (Position,Crossing):
            db.execute(delete(model).where(model.recorded_at<cutoff))
        db.execute(delete(StudentLocation).where(StudentLocation.recorded_at<cutoff,StudentLocation.tracking_context!="SOS"))
        db.commit()
if __name__=="__main__":
    import time,logging
    from .transport import escalate
    logging.basicConfig(level=logging.INFO)
    while True:
        try:
            run_once()
            with SessionLocal() as db:
                escalate(db);db.commit()
        except Exception:logging.exception("Safety maintenance failed")
        time.sleep(60)
