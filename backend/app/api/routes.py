"""Share links. Chats are analysed in the browser; only report numbers reach the server."""
import json
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, HTTPException, Request, Response

from ..services.firestore_client import firestore_client

router = APIRouter()

# Share link TTL in seconds (1 hour)
SHARE_TTL = 3600
# A Firestore document holds at most 1 MiB.
MAX_SHARE_BYTES = 900_000


@router.post("/api/share")
async def create_share_link(request: Request):
    """Store a report snapshot and return its link ID."""
    body = bytearray()
    async for chunk in request.stream():
        body += chunk
        if len(body) > MAX_SHARE_BYTES:
            raise HTTPException(status_code=413, detail="This report is too large to share")
    try:
        text = body.decode("utf-8")
        snapshot = json.loads(text)
    except (ValueError, RecursionError):
        snapshot = None
    if not isinstance(snapshot, dict) or not isinstance(snapshot.get("stats"), dict):
        raise HTTPException(status_code=400, detail="Not a report")

    share_id = str(uuid.uuid4())
    # Kept as text: Firestore rejects nested arrays and some key names.
    if not firestore_client.set(f"share:{share_id}", {"json": text}, SHARE_TTL):
        raise HTTPException(status_code=500, detail="Failed to create share link")

    expires_at = datetime.now(timezone.utc) + timedelta(seconds=SHARE_TTL)
    return {"share_id": share_id, "expires_at": expires_at.isoformat(), "ttl_seconds": SHARE_TTL}


@router.get("/api/share/{share_id}")
async def get_shared_data(share_id: str):
    """Return a stored report snapshot."""
    stored = firestore_client.get(f"share:{share_id}")
    if not stored or "json" not in stored:
        raise HTTPException(status_code=404, detail="Share link not found or expired")
    return Response(content=stored["json"], media_type="application/json")
