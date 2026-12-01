import numpy as np
from app.services import index_service as ix


def test_formulas():
    assert ix.ndvi(0.5, 0.1) == np.float64((0.5 - 0.1) / 0.6)
    assert np.isnan(ix.ndvi(0, 0))
    assert abs(ix.lst_from_landsat_st(44000) - (44000 * 0.00341802 + 149 - 273.15)) < 1e-9


def test_lulc_rules():
    c = ix.classify_lulc([0.7, 0.1, 0.1, 0.3], [-0.3, 0.2, -0.2, 0.0], [-0.4, -0.4, 0.3, -0.4])
    assert c.tolist() == [2, 1, 3, 5]


def test_summary_endpoint(client, auth):
    r = client.get("/api/v1/indices/delhi?year=2020", headers=auth)
    assert r.status_code == 200
    j = r.json()
    assert j["data_source"] in ("observed", "synthetic_demo") and j["indices"]["lst"]["mean"] > 20
    assert client.get("/api/v1/indices/delhi?year=1990", headers=auth).status_code == 422
