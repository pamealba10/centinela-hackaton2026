from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class Event(BaseModel):
    type: str  # SCAN, ROUTE_EVENT, DELIVERY_FAILED, RESCHEDULED, DELIVERED, TRACKING_QUERY, SUPPORT_CLICK
    ts: datetime
    meta: dict = Field(default_factory=dict)


class Zone(BaseModel):
    id: str
    name: str
    city: str
    incident_rate: float  # incidencias / envíos
    lat: float = 0
    lng: float = 0


class Courier(BaseModel):
    id: str
    name: str
    zone_id: str
    capacity: int
    base_load: int = 0  # paradas que ya trae asignadas hoy


class Shipment(BaseModel):
    id: str
    seller: str
    recipient_name: str
    recipient_phone: str
    address: str
    zone_id: str
    lat: float = 0
    lng: float = 0
    courier_id: Optional[str] = None
    promised_at: datetime
    pending_stops: int = 0
    avg_stop_min: int = 8
    shift_hours_left: float = 8
    auto_scan: bool = False  # los envíos "sanos" siguen generando escaneos al avanzar el tiempo
    events: list[Event] = Field(default_factory=list)
    actions_done: list[str] = Field(default_factory=list)


class Signal(BaseModel):
    code: str
    points: int
    reason: str


class RiskResult(BaseModel):
    score: int
    level: str
    signals: list[Signal]


class Message(BaseModel):
    id: int
    shipment_id: str
    ts: datetime
    direction: str            # "out" (Centinela -> persona) | "in" (persona -> Centinela)
    party: str                # "recipient" | "seller"
    text: str
    buttons: list[str] = Field(default_factory=list)
    action: Optional[str] = None
    source: str = "template"  # "template" | "llm"
    resolved: bool = False    # True cuando el destinatario ya respondió a los botones


class SupportNote(BaseModel):
    author: str
    text: str
    created_at: datetime


class SupportCase(BaseModel):
    id: str
    shipment_id: str
    reason: str
    summary: str
    summary_source: str = "template"
    status: str = "abierto"   # abierto | disputa | resuelto
    created_at: datetime
    notes: list[SupportNote] = Field(default_factory=list)
