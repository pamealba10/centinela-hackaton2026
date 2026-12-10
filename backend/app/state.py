from datetime import datetime, timedelta, timezone

from .models import Event, Message, RiskResult, Shipment, SupportCase
from .scoring import evaluate
from .seed import build_world

INCIDENT_COST_MXN = 180  # costo promedio por incidencia (supuesto del pitch)


class World:
    def __init__(self):
        self.reset()

    def reset(self):
        self.now = datetime.now(timezone.utc).replace(microsecond=0)
        self.zones, self.couriers, self.shipments = build_world(self.now)
        self.action_log: list[dict] = []
        self.prevented: set[str] = set()              # ids de incidencias evitadas (KPIs)
        self.messages: dict[str, list[Message]] = {}  # chat simulado por envío
        self.support: dict[str, SupportCase] = {}     # cola de soporte, una por envío
        self.proof_zones: set[str] = set()            # zonas con foto/código obligatorio
        self._msg_seq = 0

    def next_msg_id(self) -> int:
        self._msg_seq += 1
        return self._msg_seq

    def advance(self, hours: float):
        self.now += timedelta(hours=hours)
        for s in self.shipments.values():
            if s.auto_scan:  # los envíos sanos siguen reportando escaneos
                s.events.append(Event(type="SCAN", ts=self.now, meta={"location": "route"}))

    def risk(self, s: Shipment) -> RiskResult:
        avg = sum(z.incident_rate for z in self.zones.values()) / len(self.zones)
        ratio = self.zones[s.zone_id].incident_rate / avg
        return evaluate(s, s.events, self.now, ratio)

    def courier_load(self, courier_id: str) -> int:
        base = self.couriers[courier_id].base_load
        return base + sum(1 for s in self.shipments.values() if s.courier_id == courier_id)


world = World()  # instancia única que usan todos los routers
