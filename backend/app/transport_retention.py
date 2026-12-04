"""Explicitly scheduled retention job; no server activation by import."""
from datetime import timedelta
from sqlalchemy import delete
from .database import SessionLocal
from .transport import Position,Crossing,now
def run_once():
    with SessionLocal() as db:
        cutoff=now()-timedelta(days=7)
        for model in (Position,Crossing):
            db.execute(delete(model).where(model.recorded_at<cutoff))
        db.commit()
if __name__=="__main__":
    run_once()
