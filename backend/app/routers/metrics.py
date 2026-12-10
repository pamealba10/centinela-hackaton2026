from fastapi import APIRouter

from ..state import INCIDENT_COST_MXN, world

router = APIRouter(prefix="/metrics", tags=["metrics"])


@router.get("/summary")
def summary():
    risks = {s.id: world.risk(s) for s in world.shipments.values()}
    altos = [s for s in world.shipments.values() if risks[s.id].level == "alto"]
    lead = [max(0.0, (s.promised_at - world.now).total_seconds() / 3600) for s in altos]
    prevented = len(world.prevented)
    return {
        "now": world.now,
        "active_shipments": len(world.shipments),
        "high_risk": len(altos),
        "medium_risk": sum(r.level == "medio" for r in risks.values()),
        "normal": sum(r.level == "normal" for r in risks.values()),
        "prevented_incidents": prevented,
        "estimated_savings_mxn": prevented * INCIDENT_COST_MXN,
        "incident_cost_mxn": INCIDENT_COST_MXN,
        "actions_executed": len(world.action_log),
        "open_support_cases": sum(c.status != "resuelto" for c in world.support.values()),
        "avg_lead_time_h": round(sum(lead) / len(lead), 1) if lead else 0,
        "note": "El costo por incidencia es un supuesto para el pitch.",
    }


@router.get("/actions")
def actions_log():
    return list(reversed(world.action_log))
