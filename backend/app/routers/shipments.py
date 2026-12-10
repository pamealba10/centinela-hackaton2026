from typing import Optional

from fastapi import APIRouter, HTTPException

from ..actions import suggested_actions
from ..state import world

router = APIRouter(prefix="/shipments", tags=["shipments"])


@router.get("")
def list_shipments(level: Optional[str] = None, zone: Optional[str] = None):
    rows = []
    for s in world.shipments.values():
        r = world.risk(s)
        if (level and r.level != level) or (zone and s.zone_id != zone):
            continue
        rows.append({
            "id": s.id, "seller": s.seller, "recipient_name": s.recipient_name,
            "zone_id": s.zone_id, "courier_id": s.courier_id, "promised_at": s.promised_at,
            "score": r.score, "level": r.level,
            "top_reason": r.signals[0].reason if r.signals else None,
        })
    return sorted(rows, key=lambda x: x["score"], reverse=True)


@router.get("/{shipment_id}")
def get_shipment(shipment_id: str):
    s = world.shipments.get(shipment_id)
    if not s:
        raise HTTPException(404, "Envío no encontrado")
    r = world.risk(s)
    return {
        "now": world.now, "shipment": s, "risk": r,
        "suggested_actions": suggested_actions(s, r),
        "action_log": [e for e in world.action_log if e["shipment_id"] == s.id],
    }
