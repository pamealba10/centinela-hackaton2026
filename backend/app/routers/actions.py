from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from .. import actions
from ..state import world

router = APIRouter(tags=["actions"])


class ReplyBody(BaseModel):
    option: str  # debe ser uno de los botones del último mensaje, ej. "Confirmar"


@router.post("/shipments/{shipment_id}/actions/{action}/execute")
def execute(shipment_id: str, action: str, actor: Optional[str] = None):
    return actions.execute_action(world, shipment_id, action, actor)


@router.get("/shipments/{shipment_id}/messages")
def get_messages(shipment_id: str):
    if shipment_id not in world.shipments:
        raise HTTPException(404, "Envío no encontrado")
    return world.messages.get(shipment_id, [])


@router.post("/shipments/{shipment_id}/messages/reply")
def reply(shipment_id: str, body: ReplyBody):
    return actions.reply(world, shipment_id, body.option)


@router.post("/automation/run")
def automation_run():
    """Dispara las acciones automáticas de todos los envíos en riesgo alto."""
    results = actions.run_automation(world)
    return {"executed": len(results), "results": results}
