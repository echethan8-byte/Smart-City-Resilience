def test_cities_and_pune_missing(client, auth):
    cs = {c["id"]: c for c in client.get("/api/v1/cities", headers=auth).json()}
    assert cs["delhi"]["boundary_available"] and cs["bengaluru"]["boundary_available"]
    assert 1000 < cs["delhi"]["area_km2"] < 2500
    assert client.get("/api/v1/cities/atlantis", headers=auth).status_code == 404
    if cs["pune"]["boundary_available"]:
        assert client.get("/api/v1/spatial/pune/layer", headers=auth).status_code == 200
    else:
        assert client.get("/api/v1/spatial/pune/layer", headers=auth).status_code == 409


def test_ml(client, auth):
    r = client.post("/api/v1/ml/train", json={"city": "delhi", "model": "random_forest"}, headers=auth)
    assert r.status_code == 200 and r.json()["metrics"]["r2"] > 0.5
    p = client.post("/api/v1/ml/predict", json={"city": "delhi", "ndvi": 0.1, "ndbi": 0.2, "ndwi": -0.4}, headers=auth)
    hot = p.json()["predicted_lst_c"]
    cool = client.post("/api/v1/ml/predict", json={"city": "delhi", "ndvi": 0.7, "ndbi": -0.2, "ndwi": -0.4}, headers=auth).json()["predicted_lst_c"]
    assert hot > cool
    s = client.post("/api/v1/ml/scenario", json={"city": "delhi", "ndvi_delta": 0.1}, headers=auth).json()
    assert s["mean_change_c"] < 0
    k = client.get("/api/v1/ml/delhi/clusters?k=4", headers=auth).json()
    assert [c["cluster"] for c in k["profile"]][0] == "Cool / green"


def test_policy(client, auth):
    ivs = client.get("/api/v1/policy/interventions?city=delhi", headers=auth).json()
    r = client.get(f"/api/v1/policy/interventions/{ivs[0]['intervention_id']}/evaluate", headers=auth)
    assert r.status_code == 200 and "lst" in r.json()["effects"]
    p_res = client.get("/api/v1/policy/interventions/P01/evaluate", headers=auth)
    cs = {c["id"]: c for c in client.get("/api/v1/cities", headers=auth).json()}
    if cs["pune"]["boundary_available"]:
        assert p_res.status_code == 200 and "lst" in p_res.json()["effects"]
    else:
        assert p_res.status_code == 409


def test_dashboard_and_reports(client, auth):
    assert client.get("/api/v1/dashboard/delhi/insights", headers=auth).json()["insights"]
    cmp = client.get("/api/v1/dashboard/compare", headers=auth).json()
    assert {c["city"] for c in cmp} == {"delhi", "bengaluru", "pune"}
    for fmt in ("html", "json", "csv"):
        r = client.post("/api/v1/reports", json={"city": "bengaluru", "format": fmt}, headers=auth)
        assert r.status_code == 201, r.text
        d = client.get(f"/api/v1/reports/{r.json()['id']}/download", headers=auth)
        assert d.status_code == 200 and len(d.content) > 100
    assert len(client.get("/api/v1/reports", headers=auth).json()) >= 3


def test_boundary_upload_geojson(client, auth, tmp_path, monkeypatch):
    import json
    from app.core.config import settings
    from app.services import city_service
    monkeypatch.setattr(type(settings), "boundaries_dir", property(lambda s: tmp_path))
    city_service.reload_cities()
    assert client.get("/api/v1/spatial/pune/layer", headers=auth).status_code == 409
    assert client.get("/api/v1/policy/interventions/P01/evaluate", headers=auth).status_code == 409
    gj = {"type": "Polygon", "coordinates": [[[73.7, 18.4], [74.0, 18.4], [74.0, 18.65], [73.7, 18.65], [73.7, 18.4]]]}
    r = client.post("/api/v1/cities/pune/boundary", headers=auth, files={"file": ("p.geojson", json.dumps(gj).encode())})
    assert r.status_code == 200 and r.json()["boundary_available"] is True
    assert client.get("/api/v1/dashboard/pune/overview", headers=auth).status_code == 200
    monkeypatch.undo()                 # restore real boundary folder so later tests see Delhi/Bengaluru
    city_service.reload_cities()


def test_satellite_features_and_script(client, auth, tmp_path, monkeypatch):
    from app.core.config import settings
    monkeypatch.setattr(type(settings), "features_dir", property(lambda s: tmp_path))
    s = client.get("/api/v1/satellite/script", headers=auth)
    assert s.status_code == 200 and "code_editor_export.js" in s.json()["filename"]

    csv_data = "cell_id,year,lat,lon,ndvi,ndbi,ndwi,lst\ntest_001,2024,18.52,73.85,0.3,0.1,-0.2,32.5\n"
    up = client.post("/api/v1/satellite/pune/features", headers=auth, files={"file": ("pune_features.csv", csv_data.encode())})
    assert up.status_code == 200 and up.json()["data_source"] == "observed"

    d = client.delete("/api/v1/satellite/pune/features", headers=auth)
    assert d.status_code == 200 and d.json()["status"] == "deleted"
    monkeypatch.undo()


def test_frontend_served(client):
    r = client.get("/app/login.html")
    assert r.status_code == 200 and "loginForm" in r.text
    for page in ("overview", "spatial", "timeseries", "ml", "policy", "reports", "insights", "earthengine"):
        assert client.get(f"/app/{page}.html").status_code == 200, page
    assert client.get("/app/js/common.js").status_code == 200
    assert client.get("/", follow_redirects=False).headers["location"] == "/app/login.html"
