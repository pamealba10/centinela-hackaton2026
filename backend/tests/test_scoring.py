from app.state import World


def test_casos_estrella_son_riesgo_alto():
    w = World()
    for sid in ["RP-1001", "RP-1002", "RP-1003"]:
        assert w.risk(w.shipments[sid]).level == "alto", sid


def test_envio_normal():
    w = World()
    assert w.risk(w.shipments["RP-1020"]).level == "normal"


def test_distribucion_inicial():
    w = World()
    niveles = [w.risk(s).level for s in w.shipments.values()]
    assert niveles.count("alto") == 6
    assert niveles.count("medio") == 10
    assert niveles.count("normal") == 24


def test_avanzar_tiempo_escala_riesgo_medio():
    w = World()
    antes = w.risk(w.shipments["RP-1007"]).score
    w.advance(6)
    assert w.risk(w.shipments["RP-1007"]).score > antes


def test_score_nunca_pasa_de_100():
    w = World()
    w.advance(48)
    assert all(w.risk(s).score <= 100 for s in w.shipments.values())
