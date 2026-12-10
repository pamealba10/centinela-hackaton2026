from datetime import datetime, timedelta

from .models import Courier, Event, Shipment, Zone

NAMES = ["Ana Torres", "Luis Ramírez", "María López", "Carlos Díaz", "Sofía Herrera",
         "Jorge Castillo", "Valeria Ruiz", "Diego Morales", "Paola Vega", "Andrés Soto"]
SELLERS = ["ModaMX", "TecnoShop", "CasaViva"]
ZONE_COURIER = {"CDMX-N": "R2", "MTY-C": "R3", "GDL-H": "R5"}
ZONE_CENTER = {"CDMX-N": (19.50, -99.15), "MTY-C": (25.67, -100.31), "GDL-H": (20.66, -103.27)}


def _ago(now: datetime, hours: float = 0, minutes: float = 0) -> datetime:
    return now - timedelta(hours=hours, minutes=minutes)


def _mk(n: int, zone: str, **kw) -> Shipment:
    clat, clng = ZONE_CENTER[zone]
    return Shipment(
        lat=round(clat + (((n * 37) % 100) - 50) / 1500, 5),
        lng=round(clng + (((n * 53) % 100) - 50) / 1500, 5),
        id=f"RP-{1000 + n}",
        seller=SELLERS[n % 3],
        recipient_name=NAMES[n % len(NAMES)],
        recipient_phone=f"+52155{n:08d}",
        address=f"Calle Demo {n}, {zone}",
        zone_id=zone,
        **kw,
    )


# Caso estrella 1: estancado en hub (35 + 30 + 10 = 75)
def _stalled(n: int, now: datetime) -> Shipment:
    return _mk(n, "GDL-H", promised_at=now + timedelta(hours=1.5), pending_stops=10, avg_stop_min=12,
               events=[Event(type="SCAN", ts=_ago(now, 14), meta={"location": "hub", "hub": "Hub Guadalajara"})])


# Caso estrella 2: entrega dudosa + cliente reclama (40 + 20 + 10 = 70)
def _dudosa(n: int, now: datetime) -> Shipment:
    return _mk(n, "GDL-H", courier_id="R4", promised_at=now + timedelta(hours=2), events=[
        Event(type="SCAN", ts=_ago(now, 20), meta={"location": "hub"}),
        Event(type="ROUTE_EVENT", ts=_ago(now, 3), meta={"location": "route"}),
        Event(type="DELIVERED", ts=_ago(now, minutes=30),
              meta={"location": "route", "distance_m": 400, "has_proof": False, "stop_seconds": 12}),
        Event(type="SUPPORT_CLICK", ts=_ago(now, minutes=10)),
    ])


# Caso estrella 3: frustración (25 + 20 + 30 = 75)
def _frustrado(n: int, now: datetime) -> Shipment:
    return _mk(n, "CDMX-N", courier_id="R1", promised_at=now + timedelta(hours=2),
               pending_stops=12, avg_stop_min=15, events=[
        Event(type="DELIVERY_FAILED", ts=_ago(now, 8), meta={"location": "route"}),
        Event(type="DELIVERY_FAILED", ts=_ago(now, 3), meta={"location": "route"}),
        Event(type="ROUTE_EVENT", ts=_ago(now, 1), meta={"location": "route"}),
        *[Event(type="TRACKING_QUERY", ts=_ago(now, minutes=m)) for m in (100, 70, 40, 10)],
    ])


# Riesgo medio: un intento fallido + ruta cargada (25 + 30 = 55)
def _medio(n: int, now: datetime) -> Shipment:
    if n % 2 == 0:
        zone, courier = "MTY-C", "R3"
    else:
        zone, courier = "CDMX-N", ("R1" if n % 4 == 3 else "R2")
    return _mk(n, zone, courier_id=courier, promised_at=now + timedelta(hours=1.5),
               pending_stops=9, avg_stop_min=15, events=[
        Event(type="DELIVERY_FAILED", ts=_ago(now, 5), meta={"location": "route"}),
        Event(type="ROUTE_EVENT", ts=_ago(now, 1), meta={"location": "route"}),
    ])


# Normal: eventos limpios, promesa lejana
def _normal(n: int, now: datetime) -> Shipment:
    zone = ["CDMX-N", "MTY-C", "GDL-H"][n % 3]
    return _mk(n, zone, courier_id=ZONE_COURIER[zone], promised_at=now + timedelta(hours=30),
               pending_stops=3, auto_scan=True, events=[
        Event(type="SCAN", ts=_ago(now, 3), meta={"location": "hub"}),
        Event(type="ROUTE_EVENT", ts=_ago(now, 1), meta={"location": "route"}),
    ])


def build_world(now: datetime):
    zones = {z.id: z for z in [
        Zone(id="CDMX-N", name="CDMX Norte", city="CDMX", incident_rate=0.03, lat=19.50, lng=-99.15),
        Zone(id="MTY-C", name="Monterrey Centro", city="Monterrey", incident_rate=0.04, lat=25.67, lng=-100.31),
        Zone(id="GDL-H", name="Guadalajara Oriente", city="Guadalajara", incident_rate=0.20, lat=20.66, lng=-103.27),
    ]}
    couriers = {c.id: c for c in [
        Courier(base_load=22, id="R1", name="Pedro Gómez", zone_id="CDMX-N", capacity=25),
        Courier(base_load=9, id="R2", name="Laura Méndez", zone_id="CDMX-N", capacity=25),
        Courier(base_load=16, id="R3", name="Iván Salas", zone_id="MTY-C", capacity=20),
        Courier(base_load=18, id="R4", name="Karen Ortiz", zone_id="GDL-H", capacity=20),
        Courier(base_load=6, id="R5", name="Hugo Vargas", zone_id="GDL-H", capacity=20),
    ]}
    ships = [_stalled(1, now), _dudosa(2, now), _frustrado(3, now),
             _stalled(4, now), _dudosa(5, now), _frustrado(6, now)]      # 6 en riesgo alto
    ships += [_medio(n, now) for n in range(7, 17)]                       # 10 en riesgo medio
    ships += [_normal(n, now) for n in range(17, 41)]                     # 24 normales
    return zones, couriers, {s.id: s for s in ships}
