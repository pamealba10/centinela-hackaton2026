from datetime import datetime, timedelta

from .models import Event, RiskResult, Shipment, Signal

# Solo los eventos operativos reinician el contador de estancamiento
# (una consulta de rastreo del cliente NO significa que el paquete se movió).
OPERATIONAL = {"SCAN", "ROUTE_EVENT", "DELIVERY_FAILED", "RESCHEDULED", "DELIVERED"}


def level_of(score: int) -> str:
    return "alto" if score >= 70 else "medio" if score >= 40 else "normal"


def evaluate(
    shipment: Shipment,
    events: list[Event],
    now: datetime,
    zone_rate_ratio: float = 1.0,
) -> RiskResult:
    """Función pura: entrada = envío + eventos + 'ahora'; salida = score y razones."""
    signals: list[Signal] = []

    ops = [e for e in events if e.type in OPERATIONAL] or events
    last = max(ops, key=lambda e: e.ts)
    idle_h = (now - last.ts).total_seconds() / 3600
    delivered = any(e.type == "DELIVERED" for e in events)

    # 1. Estancamiento en hub o en ruta
    in_hub = last.meta.get("location") == "hub"
    if (in_hub and idle_h > 12) or (not in_hub and last.type != "DELIVERED" and idle_h > 6):
        lugar = last.meta.get("hub", "hub") if in_hub else "ruta"
        signals.append(Signal(
            code="STALLED", points=35,
            reason=f"Sin escaneo hace {idle_h:.0f} h en {lugar}",
        ))

    # 2. Ventana de entrega comprometida
    if not delivered and "WINDOW_FIXED" not in shipment.actions_done:
        projected_h = shipment.pending_stops * shipment.avg_stop_min / 60
        if now + timedelta(hours=projected_h) > shipment.promised_at or projected_h > shipment.shift_hours_left:
            signals.append(Signal(
                code="WINDOW", points=30,
                reason="La ETA proyectada supera la promesa de entrega",
            ))

    # 3. Reintentos o fallos previos
    failed = sum(e.type == "DELIVERY_FAILED" for e in events)
    resched = sum(e.type == "RESCHEDULED" for e in events)
    if (failed >= 1 or resched >= 2) and "RETRY_FIXED" not in shipment.actions_done:
        signals.append(Signal(
            code="RETRIES", points=25,
            reason=f"{failed} intento(s) fallido(s), {resched} reprogramación(es)",
        ))

    # 4. Anomalía en el cierre de entrega
    confirmed = any(e.type == "CUSTOMER_CONFIRMED" for e in events)
    if not confirmed:
        for e in events:
            if e.type == "DELIVERED":
                m = e.meta
                if (
                    m.get("distance_m", 0) > 150
                    or not m.get("has_proof", True)
                    or m.get("stop_seconds", 999) < 30
                ):
                    signals.append(Signal(
                        code="SUSPICIOUS_CLOSE", points=40,
                        reason=(
                            f"Entregado a {m.get('distance_m', '?')} m, "
                            f"sin evidencia o parada de {m.get('stop_seconds', '?')} s"
                        ),
                    ))
                    break

    # 5. Frustración del destinatario
    recent = [
        e for e in events
        if e.type == "TRACKING_QUERY" and timedelta(0) <= now - e.ts <= timedelta(hours=2)
    ]
    if len(recent) >= 3 or any(e.type == "SUPPORT_CLICK" for e in events):
        if "SUPPORT_ESCALATED" not in shipment.actions_done:
            clicked = any(e.type == "SUPPORT_CLICK" for e in events)
            signals.append(Signal(
                code="FRUSTRATION", points=20,
                reason=(
                    "El destinatario pidió contactar a soporte"
                    if clicked else f"{len(recent)} consultas de rastreo en 2 h"
                ),
            ))

    # Modificador: historial de zona/repartidor
    if zone_rate_ratio > 2:
        signals.append(Signal(
            code="ZONE_HISTORY", points=10,
            reason="La zona tiene más de 2x el promedio de incidencias",
        ))

    score = min(100, sum(s.points for s in signals))  # las señales pueden sumar >100
    return RiskResult(score=score, level=level_of(score), signals=signals)
