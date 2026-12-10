from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import HTTPException

from . import llm
from .models import Event, Message, RiskResult, Shipment, SupportCase
from .scoring import OPERATIONAL
from .state import World

MX = timezone(timedelta(hours=-6))  # hora de México (sin horario de verano)


def _hhmm(dt: datetime) -> str:
    return dt.astimezone(MX).strftime("%H:%M")


# --------------------------------------------------------------------------- catálogo
@dataclass(frozen=True)
class ActionDef:
    code: str
    signal: str            # señal que la dispara
    label: str
    description: str
    actor: str             # quién la ejecuta por defecto
    auto: bool = False     # corre sola con /automation/run
    once: bool = True      # solo se puede ejecutar una vez por envío
    needs_reply: bool = False  # el riesgo baja cuando el destinatario responde


CATALOG: dict[str, ActionDef] = {d.code: d for d in [
    ActionDef("VERIFY_HUB", "STALLED", "Verificar paquete y priorizar salida",
              "Solicita verificación física, prioriza el paquete en la siguiente salida y avisa al seller con nueva ETA.",
              "coordinador", once=False),
    ActionDef("NOTIFY_NEW_WINDOW", "WINDOW", "Avisar nueva ventana de entrega",
              "Envía WhatsApp al destinatario con la nueva ventana y botones Confirmar / Cambiar horario.",
              "auto", auto=True),
    ActionDef("OFFER_PICKUP", "RETRIES", "Ofrecer reprogramar o punto de recolección",
              "Evita el siguiente intento fallido: el destinatario elige fecha o punto de recolección.",
              "auto", auto=True, needs_reply=True),
    ActionDef("VALIDATE_DELIVERY", "SUSPICIOUS_CLOSE", "Validar entrega con el destinatario",
              "Pone el 'Entregado' en revisión, pregunta al destinatario y alerta a soporte.",
              "auto", auto=True, needs_reply=True),
    ActionDef("ESCALATE_SUPPORT", "FRUSTRATION", "Escalar a soporte con mensaje empático",
              "Abre caso prioritario con resumen y envía un mensaje con el estatus real.",
              "auto", auto=True),
    ActionDef("REQUIRE_PROOF", "ZONE_HISTORY", "Exigir código o foto geolocalizada en la zona",
              "Prevención estructural: no baja el score del envío, reduce riesgo futuro en la zona.",
              "coordinador"),
]}


def suggested_actions(s: Shipment, risk: RiskResult) -> list[dict]:
    out = []
    for sig in risk.signals:
        code = next((d.code for d in CATALOG.values() if d.signal == sig.code), None)
        if not code:
            continue
        d = CATALOG[code]
        if code in s.actions_done:
            status = "ejecutada"
            if d.needs_reply:
                status = "en_disputa" if "DELIVERY_DISPUTED" in s.actions_done else "esperando_respuesta"
        else:
            status = "disponible"
        out.append({
            "code": d.code, "label": d.label, "description": d.description, "actor": d.actor,
            "auto": d.auto, "signal": sig.code, "reason": sig.reason, "status": status,
        })
    return out


# --------------------------------------------------------------------------- utilidades
def _last_op(s: Shipment) -> Event:
    ops = [e for e in s.events if e.type in OPERATIONAL] or s.events
    return max(ops, key=lambda e: e.ts)


def _send(w: World, s: Shipment, party: str, text: str, buttons: list[str] | None = None,
          action: str | None = None, must_keep: list[str] | None = None, source: str | None = None) -> Message:
    src = source or "template"
    if source is None:
        text, src = llm.polish_message(text, must_keep or [s.id])
    msg = Message(id=w.next_msg_id(), shipment_id=s.id, ts=w.now, direction="out", party=party,
                  text=text, buttons=buttons or [], action=action, source=src)
    w.messages.setdefault(s.id, []).append(msg)
    return msg


def _case_template(w: World, s: Shipment, reason: str) -> str:
    r = w.risk(s)
    signals = "; ".join(x.reason for x in r.signals) or "sin señales activas"
    return (f"Envío {s.id} ({s.seller}) para {s.recipient_name}. Riesgo {r.score}/100. "
            f"Motivo: {reason}. Señales: {signals}.")


def _open_case(w: World, s: Shipment, reason: str) -> SupportCase:
    summary, src = llm.summarize_case(_case_template(w, s, reason), [s.id])
    case = w.support.get(s.id)
    if case:  # un solo caso por envío: se actualiza
        case.reason, case.summary, case.summary_source = reason, summary, src
        if case.status == "resuelto":
            case.status = "abierto"
    else:
        case = SupportCase(id=f"CS-{s.id}", shipment_id=s.id, reason=reason, summary=summary,
                           summary_source=src, created_at=w.now)
        w.support[s.id] = case
    return case


def _track(w: World, sid: str, before: str, after: str) -> bool:
    """Una incidencia se considera evitada cuando un envío en riesgo alto deja de estarlo."""
    if before == "alto" and after != "alto" and sid not in w.prevented:
        w.prevented.add(sid)
        return True
    return False


def _log(w: World, s: Shipment, code: str, label: str, actor: str,
         before: RiskResult, after: RiskResult, prevented: bool) -> dict:
    entry = {
        "ts": w.now, "shipment_id": s.id, "action": code, "label": label, "actor": actor,
        "score_before": before.score, "score_after": after.score,
        "level_before": before.level, "level_after": after.level, "prevented": prevented,
    }
    w.action_log.append(entry)
    return entry


# --------------------------------------------------------------------------- ejecutores
def _verify_hub(w: World, s: Shipment) -> list[Message]:
    last = _last_op(s)
    idle_h = (w.now - last.ts).total_seconds() / 3600
    in_hub = last.meta.get("location") == "hub"
    place = last.meta.get("hub", "hub") if in_hub else "ruta"
    s.events.append(Event(type="SCAN", ts=w.now,
                          meta={"location": last.meta.get("location", "route"), "verified": True}))
    eta = _hhmm(w.now + timedelta(hours=3))
    text = (f"Aviso para {s.seller}: el envío {s.id} llevaba {idle_h:.0f} h sin movimiento en {place}. "
            f"Se verificó físicamente y se priorizó en la siguiente salida. Nueva ETA: {eta}.")
    return [_send(w, s, "seller", text, action="VERIFY_HUB", must_keep=[s.id, eta])]


def _notify_window(w: World, s: Shipment) -> list[Message]:
    projected_h = s.pending_stops * s.avg_stop_min / 60
    s.promised_at = w.now + timedelta(hours=projected_h + 1)
    s.actions_done.append("WINDOW_FIXED")
    start, end = _hhmm(max(w.now, s.promised_at - timedelta(hours=1))), _hhmm(s.promised_at + timedelta(hours=1))
    text = (f"Hola {s.recipient_name}, tu pedido {s.id} de {s.seller} llegará entre las {start} y las {end}. "
            f"¿Te funciona este horario?")
    return [_send(w, s, "recipient", text, ["Confirmar", "Cambiar horario"],
                  action="NOTIFY_NEW_WINDOW", must_keep=[s.id, start, end])]


def _offer_pickup(w: World, s: Shipment) -> list[Message]:
    text = (f"Hola {s.recipient_name}, no pudimos entregar tu pedido {s.id}. Para evitar otro intento fallido, "
            f"elige: reprogramar con la fecha que prefieras o recogerlo en un punto cercano.")
    return [_send(w, s, "recipient", text, ["Reprogramar", "Punto de recolección"],
                  action="OFFER_PICKUP", must_keep=[s.id])]


def _validate_delivery(w: World, s: Shipment) -> list[Message]:
    _open_case(w, s, "Entrega sospechosa en validación")
    text = f"Hola {s.recipient_name}, nuestro sistema marcó tu pedido {s.id} como entregado. ¿Lo recibiste?"
    return [_send(w, s, "recipient", text, ["Sí, lo recibí", "No lo recibí"],
                  action="VALIDATE_DELIVERY", must_keep=[s.id])]


def _escalate_support(w: World, s: Shipment) -> list[Message]:
    s.actions_done.append("SUPPORT_ESCALATED")
    _open_case(w, s, "Destinatario frustrado, escalado de forma proactiva")
    estado = "en el hub" if _last_op(s).meta.get("location") == "hub" else "en ruta"
    text = (f"Hola {s.recipient_name}, sabemos que estás pendiente de tu pedido {s.id}. "
            f"Está {estado} y un agente de soporte ya tiene tu caso: te contactará en menos de 30 minutos.")
    return [_send(w, s, "recipient", text, action="ESCALATE_SUPPORT", must_keep=[s.id])]


def _require_proof(w: World, s: Shipment) -> list[Message]:
    w.proof_zones.add(s.zone_id)
    return []


HANDLERS = {
    "VERIFY_HUB": _verify_hub,
    "NOTIFY_NEW_WINDOW": _notify_window,
    "OFFER_PICKUP": _offer_pickup,
    "VALIDATE_DELIVERY": _validate_delivery,
    "ESCALATE_SUPPORT": _escalate_support,
    "REQUIRE_PROOF": _require_proof,
}


def execute_action(w: World, shipment_id: str, code: str, actor: Optional[str] = None) -> dict:
    s = w.shipments.get(shipment_id)
    if not s:
        raise HTTPException(404, "Envío no encontrado")
    d = CATALOG.get(code)
    if not d:
        raise HTTPException(404, f"La acción {code} no existe")
    before = w.risk(s)
    if d.signal not in {x.code for x in before.signals}:
        raise HTTPException(409, "Esta acción no aplica: la señal que la dispara no está activa")
    if d.once and code in s.actions_done:
        raise HTTPException(409, "Esta acción ya se ejecutó para este envío")

    messages = HANDLERS[code](w, s)
    if d.once:
        s.actions_done.append(code)
    after = w.risk(s)
    prevented = _track(w, s.id, before.level, after.level)
    entry = _log(w, s, code, d.label, actor or d.actor, before, after, prevented)
    return {"action": code, "label": d.label, "actor": entry["actor"], "messages": messages,
            "before": {"score": before.score, "level": before.level},
            "after": {"score": after.score, "level": after.level},
            "prevented": prevented}


# --------------------------------------------------------------------------- respuestas del destinatario
def reply(w: World, shipment_id: str, option: str) -> dict:
    s = w.shipments.get(shipment_id)
    if not s:
        raise HTTPException(404, "Envío no encontrado")
    pending = next((m for m in reversed(w.messages.get(s.id, []))
                    if m.direction == "out" and m.party == "recipient" and m.buttons and not m.resolved), None)
    if not pending:
        raise HTTPException(409, "No hay un mensaje con botones esperando respuesta")
    if option not in pending.buttons:
        raise HTTPException(422, f"Opción inválida. Opciones: {pending.buttons}")

    before = w.risk(s)
    pending.resolved = True
    w.messages[s.id].append(Message(id=w.next_msg_id(), shipment_id=s.id, ts=w.now, direction="in",
                                    party="recipient", text=option))
    code, ack = pending.action, ""

    if code == "NOTIFY_NEW_WINDOW":
        if option == "Confirmar":
            s.events.append(Event(type="CUSTOMER_CONFIRMED_WINDOW", ts=w.now))
            ack = "¡Listo! Tu horario quedó confirmado."
        else:
            _open_case(w, s, "El destinatario pidió cambiar la ventana de entrega")
            ack = "Entendido. Un agente te contactará para acordar otro horario."
    elif code == "OFFER_PICKUP":
        s.events.append(Event(type="RESCHEDULED_CONFIRMED", ts=w.now, meta={"option": option}))
        s.actions_done.append("RETRY_FIXED")
        ack = ("Perfecto, reprogramamos tu entrega y te avisaremos con anticipación."
               if option == "Reprogramar" else
               "Perfecto, te enviaremos la dirección del punto de recolección y tu código.")
    elif code == "VALIDATE_DELIVERY":
        if option.startswith("Sí"):
            s.events.append(Event(type="CUSTOMER_CONFIRMED", ts=w.now))
            if s.id in w.support:
                w.support[s.id].status = "resuelto"
            ack = "¡Gracias por confirmar!"
        else:
            s.actions_done.append("DELIVERY_DISPUTED")
            case = _open_case(w, s, "Destinatario NO recibió el paquete (disputa confirmada)")
            case.status = "disputa"
            ack = ("Lamentamos lo ocurrido. Abrimos una validación con evidencia (foto, GPS y ruta) "
                   "y un agente te contactará.")

    out = _send(w, s, "recipient", ack, action=code, source="template") if ack else None
    after = w.risk(s)
    prevented = _track(w, s.id, before.level, after.level)
    _log(w, s, f"REPLY:{code}", f"Respuesta del destinatario: {option}", "destinatario", before, after, prevented)
    return {"messages": w.messages[s.id], "reply_sent": out,
            "before": {"score": before.score, "level": before.level},
            "after": {"score": after.score, "level": after.level},
            "prevented": prevented}


# --------------------------------------------------------------------------- automatización
def run_automation(w: World) -> list[dict]:
    """Ejecuta las acciones marcadas como automáticas para los envíos en riesgo alto."""
    results = []
    rows = sorted(((w.risk(s), s) for s in w.shipments.values()), key=lambda x: x[0].score, reverse=True)
    for risk, s in rows:
        if risk.level != "alto":
            continue
        for sig in risk.signals:
            code = next((d.code for d in CATALOG.values() if d.signal == sig.code), None)
            if not code or not CATALOG[code].auto:
                continue
            try:
                res = execute_action(w, s.id, code, actor="auto")
            except HTTPException:
                continue
            results.append({"shipment_id": s.id, "action": code,
                            "before": res["before"], "after": res["after"], "prevented": res["prevented"]})
    return results
