from fastapi import APIRouter

from ..state import world

router = APIRouter(prefix="/support", tags=["support"])


@router.get("/queue")
def queue():
    rows = []
    for case in world.support.values():
        s = world.shipments[case.shipment_id]
        r = world.risk(s)
        rows.append({**case.model_dump(), "score": r.score, "level": r.level,
                     "recipient_name": s.recipient_name, "seller": s.seller,
                     "signals": [x.reason for x in r.signals]})
    order = {"disputa": 0, "abierto": 1, "resuelto": 2}
    return sorted(rows, key=lambda x: (order.get(x["status"], 3), -x["score"]))
