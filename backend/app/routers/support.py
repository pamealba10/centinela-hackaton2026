from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from .. import llm
from ..models import SupportCase, SupportNote
from ..state import world

router = APIRouter(prefix="/support", tags=["support"])


class OpenCaseBody(BaseModel):
    reason: str = "Seguimiento preventivo solicitado por soporte"


class AddNoteBody(BaseModel):
    text: str = Field(min_length=1, max_length=2000)
    author: str = Field(default="Agente de soporte", max_length=100)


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


@router.post("/cases/{shipment_id}")
def open_case(shipment_id: str, body: OpenCaseBody = OpenCaseBody()):
    shipment = world.shipments.get(shipment_id)
    if not shipment:
        raise HTTPException(404, "Envío no encontrado")
    if shipment_id in world.support:
        raise HTTPException(409, "Ya existe un expediente para este envío")

    reason = body.reason.strip() or "Seguimiento preventivo solicitado por soporte"
    risk = world.risk(shipment)
    signals = "; ".join(signal.reason for signal in risk.signals) or "sin señales activas"
    template = (
        f"Envío {shipment.id} ({shipment.seller}) para {shipment.recipient_name}. "
        f"Riesgo {risk.score}/100. Motivo: {reason}. Señales: {signals}."
    )
    summary, source = llm.summarize_case(template, [shipment.id])
    case = SupportCase(
        id=f"CS-{shipment.id}",
        shipment_id=shipment.id,
        reason=reason,
        summary=summary,
        summary_source=source,
        created_at=world.now,
    )
    world.support[shipment.id] = case
    return case.model_dump()


@router.post("/cases/{shipment_id}/notes")
def add_note(shipment_id: str, body: AddNoteBody):
    case = world.support.get(shipment_id)
    if not case:
        raise HTTPException(404, "No existe un expediente para este envío")

    text = body.text.strip()
    if not text:
        raise HTTPException(422, "La nota no puede estar vacía")
    author = body.author.strip() or "Agente de soporte"
    note = SupportNote(author=author, text=text, created_at=world.now)
    case.notes.append(note)
    return note


@router.post("/cases/{shipment_id}/resolve")
def resolve_case(shipment_id: str):
    case = world.support.get(shipment_id)
    if not case:
        raise HTTPException(404, "No existe un expediente para este envío")
    case.status = "resuelto"
    return {"shipment_id": shipment_id, "status": case.status}
