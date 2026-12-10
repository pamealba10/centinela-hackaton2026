import pytest
from fastapi.testclient import TestClient

from app import llm
from app.main import app
from app.state import world

client = TestClient(app)


@pytest.fixture(autouse=True)
def fresh_world(monkeypatch):
    monkeypatch.setattr(llm, "_ask", lambda prompt: None)  # sin red: siempre plantilla
    world.reset()


def level(sid):
    return client.get(f"/shipments/{sid}").json()["risk"]["level"]


def test_flujo_estancado_baja_riesgo_y_suma_ahorro():
    assert level("RP-1001") == "alto"
    r = client.post("/shipments/RP-1001/actions/VERIFY_HUB/execute").json()
    assert r["before"]["level"] == "alto" and r["after"]["level"] == "medio" and r["prevented"]
    client.post("/shipments/RP-1001/actions/NOTIFY_NEW_WINDOW/execute")
    assert level("RP-1001") == "normal"
    m = client.get("/metrics/summary").json()
    assert m["prevented_incidents"] == 1 and m["estimated_savings_mxn"] == 180


def test_entrega_dudosa_se_resuelve_con_respuesta_del_cliente():
    client.post("/shipments/RP-1002/actions/VALIDATE_DELIVERY/execute")
    assert level("RP-1002") == "alto"  # sigue alto hasta que el cliente responde
    msgs = client.get("/shipments/RP-1002/messages").json()
    assert msgs[0]["buttons"] == ["Sí, lo recibí", "No lo recibí"]
    r = client.post("/shipments/RP-1002/messages/reply", json={"option": "Sí, lo recibí"}).json()
    assert r["after"]["level"] == "normal" and r["prevented"]
    cola = client.get("/support/queue").json()
    assert cola[0]["status"] == "resuelto"


def test_cliente_dice_que_no_recibio_mantiene_el_riesgo():
    client.post("/shipments/RP-1002/actions/VALIDATE_DELIVERY/execute")
    r = client.post("/shipments/RP-1002/messages/reply", json={"option": "No lo recibí"}).json()
    assert r["after"]["level"] == "alto" and not r["prevented"]
    assert client.get("/support/queue").json()[0]["status"] == "disputa"


def test_frustrado_se_limpia_con_tres_acciones():
    client.post("/shipments/RP-1003/actions/ESCALATE_SUPPORT/execute")
    client.post("/shipments/RP-1003/actions/NOTIFY_NEW_WINDOW/execute")
    client.post("/shipments/RP-1003/actions/OFFER_PICKUP/execute")
    client.post("/shipments/RP-1003/messages/reply", json={"option": "Reprogramar"})
    assert level("RP-1003") == "normal"


def test_accion_que_no_aplica_o_repetida_da_409():
    assert client.post("/shipments/RP-1020/actions/VERIFY_HUB/execute").status_code == 409
    assert client.post("/shipments/RP-1003/actions/ESCALATE_SUPPORT/execute").status_code == 200
    assert client.post("/shipments/RP-1003/actions/ESCALATE_SUPPORT/execute").status_code == 409
    assert client.post("/shipments/RP-1003/actions/NO_EXISTE/execute").status_code == 404


def test_respuesta_con_opcion_invalida():
    client.post("/shipments/RP-1003/actions/NOTIFY_NEW_WINDOW/execute")
    r = client.post("/shipments/RP-1003/messages/reply", json={"option": "Quizá"})
    assert r.status_code == 422


def test_envio_de_mensaje_personalizado_se_guarda_en_conversacion():
    response = client.post(
        "/shipments/RP-1001/messages",
        json={"text": "Hola, confirmamos el seguimiento de tu envío."},
    )

    assert response.status_code == 200
    assert response.json()["direction"] == "out"
    assert response.json()["party"] == "recipient"
    assert response.json()["text"] == "Hola, confirmamos el seguimiento de tu envío."
    assert client.get("/shipments/RP-1001/messages").json()[0]["text"] == response.json()["text"]
    assert client.post("/shipments/RP-1001/messages", json={"text": "   "}).status_code == 422


def test_soporte_crea_expediente_agrega_nota_y_resuelve():
    created = client.post("/support/cases/RP-1001", json={})
    assert created.status_code == 200
    assert created.json()["status"] == "abierto"

    note = client.post(
        "/support/cases/RP-1001/notes",
        json={"text": "Se confirmó el seguimiento con el coordinador."},
    )
    assert note.status_code == 200
    assert note.json()["author"] == "Agente de soporte"
    assert client.get("/support/queue").json()[0]["notes"][0]["text"] == note.json()["text"]

    resolved = client.post("/support/cases/RP-1001/resolve")
    assert resolved.json()["status"] == "resuelto"
    assert client.get("/support/queue").json()[0]["status"] == "resuelto"
    assert client.post("/support/cases/RP-1001", json={}).status_code == 409


def test_automatizacion_corre_acciones_auto_en_riesgo_alto():
    r = client.post("/automation/run").json()
    assert r["executed"] > 0
    assert all(x["action"] != "VERIFY_HUB" for x in r["results"])  # esa es manual


def test_reasignar_parada_baja_la_carga_de_ruta():
    medio = client.get("/shipments?level=medio").json()
    s = next(x for x in medio if x["courier_id"] == "R1")
    antes = client.get(f"/shipments/{s['id']}").json()["risk"]["score"]
    r = client.post("/coordinator/reassign", json={"shipment_id": s["id"], "courier_id": "R2"}).json()
    assert r["after"]["score"] < antes
    bad = client.post("/coordinator/reassign", json={"shipment_id": s["id"], "courier_id": "R5"})
    assert bad.status_code == 400  # otra zona


def test_rutas_del_coordinador():
    d = client.get("/coordinator/routes").json()
    r1 = next(c for c in d["couriers"] if c["id"] == "R1")
    assert r1["suggested_reassign_to"] == "R2" and r1["at_risk_stops"]
    assert any(s["id"] == "RP-1001" for s in d["unassigned"])


def test_simulador_avanza_y_reinicia():
    client.post("/simulation/advance", json={"hours": 6})
    assert client.get("/metrics/summary").json()["high_risk"] == 16
    client.post("/simulation/reset")
    assert client.get("/metrics/summary").json()["high_risk"] == 6


def test_llm_valido_se_usa_pero_si_pierde_datos_cae_a_plantilla(monkeypatch):
    monkeypatch.setattr(llm, "_ask", lambda p: "Hola, tu pedido RP-1003 ya viene en camino.")
    m = client.post("/shipments/RP-1003/actions/ESCALATE_SUPPORT/execute").json()["messages"][0]
    assert m["source"] == "llm"
    monkeypatch.setattr(llm, "_ask", lambda p: "Hola, tu pedido viene en camino.")  # sin folio
    m = client.post("/shipments/RP-1003/actions/NOTIFY_NEW_WINDOW/execute").json()["messages"][0]
    assert m["source"] == "template" and "RP-1003" in m["text"]
