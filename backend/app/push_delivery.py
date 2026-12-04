import json
from urllib.error import URLError
from urllib.request import Request, urlopen

from fastapi import HTTPException
from sqlalchemy import select

from .config import settings
from .models import PushSubscription


def deliver_push(db, tenant_id: int, assigned_to: int | None, title: str, body: str, data: dict) -> dict:
    query = select(PushSubscription).where(PushSubscription.tenant_id == tenant_id, PushSubscription.active.is_(True))
    if assigned_to is not None:
        query = query.where(PushSubscription.user_id == assigned_to)
    subscriptions = db.scalars(query).all()
    if not subscriptions:
        return {"state": "no_devices", "devices": 0}
    if not settings.PUSH_DELIVERY_ENABLED:
        return {"state": "queued", "devices": len(subscriptions)}
    payload = {"notifications": [{"token": row.device_token, "platform": row.platform, "title": title, "body": body, "data": data} for row in subscriptions]}
    headers = {"Content-Type": "application/json"}
    if settings.PUSH_PROVIDER_TOKEN:
        headers["Authorization"] = "Bearer " + settings.PUSH_PROVIDER_TOKEN
    request = Request(settings.PUSH_PROVIDER_URL, data=json.dumps(payload).encode(), headers=headers, method="POST")
    try:
        with urlopen(request, timeout=15) as response:
            if response.status < 200 or response.status >= 300:
                raise HTTPException(502, "Push provider rejected notification")
    except (URLError, TimeoutError) as error:
        raise HTTPException(502, "Push provider unavailable") from error
    return {"state": "delivered", "devices": len(subscriptions)}
