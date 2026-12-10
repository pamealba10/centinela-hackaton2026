from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from .. import actions
from ..models import Message
from ..state import world

router = APIRouter(tags=["actions"])


class ReplyBody(BaseModel):
    option: str  # debe ser uno de los botones del último mensaje, ej. "Confirmar"


class OutboundMessageBody(BaseModel):
    text: str = Field(min_length=1, max_length=1000)


@router.post("/shipments/{shipment_id}/actions/{action}/execute")
def execute(shipment_id: str, action: str, actor: Optional[str] = None):
    return actions.execute_action(world, shipment_id, action, actor)


@router.get("/shipments/{shipment_id}/messages")
def get_messages(shipment_id: str):
    if shipment_id not in world.shipments:
        raise HTTPException(404, "Envío no encontrado")
    return world.messages.get(shipment_id, [])


@router.post("/shipments/{shipment_id}/messages", response_model=Message)
def send_message(shipment_id: str, body: OutboundMessageBody):
    if shipment_id not in world.shipments:
        raise HTTPException(404, "Envío no encontrado")

    text = body.text.strip()
    if not text:
        raise HTTPException(422, "El mensaje no puede estar vacío")

    message = Message(
        id=world.next_msg_id(),
        shipment_id=shipment_id,
        ts=world.now,
        direction="out",
        party="recipient",
        text=text,
        source="template",
    )
    world.messages.setdefault(shipment_id, []).append(message)
    return message


@router.post("/shipments/{shipment_id}/messages/reply")
def reply(shipment_id: str, body: ReplyBody):
    return actions.reply(world, shipment_id, body.option)


@router.post("/automation/run")
def automation_run():
    """Dispara las acciones automáticas de todos los envíos en riesgo alto."""
    results = actions.run_automation(world)
    return {"executed": len(results), "results": results}
