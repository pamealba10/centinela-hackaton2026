from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from ..state import world
from ..actions import _log, _track

router = APIRouter(prefix="/coordinator", tags=["coordinator"])


class ReassignBody(BaseModel):
    shipment_id: str
    courier_id: str


def _stop(s):
    r = world.risk(s)
    return {"id": s.id, "recipient_name": s.recipient_name, "lat": s.lat, "lng": s.lng,
            "score": r.score, "level": r.level, "top_reason": r.signals[0].reason if r.signals else None}


@router.get("/routes")
def routes():
    at_risk = [s for s in world.shipments.values() if world.risk(s).level != "normal"]
    couriers = []
    for c in world.couriers.values():
        load = world.courier_load(c.id)
        alternatives = [o for o in world.couriers.values()
                        if o.id != c.id and o.zone_id == c.zone_id and world.courier_load(o.id) < o.capacity]
        best = min(alternatives, key=lambda o: world.courier_load(o.id), default=None)
        couriers.append({
            "id": c.id, "name": c.name, "zone_id": c.zone_id, "capacity": c.capacity, "load": load,
            "utilization": round(load / c.capacity, 2),
            "suggested_reassign_to": best.id if best else None,
            "at_risk_stops": sorted((_stop(s) for s in at_risk if s.courier_id == c.id),
                                    key=lambda x: x["score"], reverse=True),
        })
    return {
        "couriers": couriers,
        "unassigned": sorted((_stop(s) for s in at_risk if not s.courier_id),
                             key=lambda x: x["score"], reverse=True),
        "zones": [{"id": z.id, "name": z.name, "lat": z.lat, "lng": z.lng,
                   "incident_rate": z.incident_rate, "proof_required": z.id in world.proof_zones}
                  for z in world.zones.values()],
    }


@router.post("/reassign")
def reassign(body: ReassignBody):
    s = world.shipments.get(body.shipment_id)
    c = world.couriers.get(body.courier_id)
    if not s or not c:
        raise HTTPException(404, "Envío o repartidor no encontrado")
    if s.courier_id == c.id:
        raise HTTPException(400, "El envío ya está asignado a ese repartidor")
    if c.zone_id != s.zone_id:
        raise HTTPException(400, "El repartidor debe ser de la misma zona del envío")
    if world.courier_load(c.id) >= c.capacity:
        raise HTTPException(409, "El repartidor no tiene capacidad")

    before = world.risk(s)
    s.courier_id = c.id
    s.pending_stops = min(s.pending_stops, 3)  # la parada pasa a una ruta ligera
    after = world.risk(s)
    prevented = _track(world, s.id, before.level, after.level)
    _log(world, s, "REASSIGN", f"Reasignado a {c.name}", "coordinador", before, after, prevented)
    return {"shipment_id": s.id, "courier_id": c.id, "courier_load": world.courier_load(c.id),
            "before": {"score": before.score, "level": before.level},
            "after": {"score": after.score, "level": after.level}, "prevented": prevented}
