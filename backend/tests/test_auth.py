def test_health_is_public(client):
    r = client.get("/health")
    assert r.status_code == 200 and r.json()["cities"]["delhi"] is True


def test_protected_requires_token(client):
    assert client.get("/api/v1/cities").status_code == 401


def test_bad_login(client):
    assert client.post("/api/v1/auth/login", data={"username": "admin", "password": "nope"}).status_code == 401


def test_register_and_me(client):
    r = client.post("/api/v1/auth/register", json={"username": "ana_lyst", "password": "longenough1"})
    assert r.status_code == 201 and r.json()["role"] == "analyst"
    tok = client.post("/api/v1/auth/login", data={"username": "ana_lyst", "password": "longenough1"}).json()["access_token"]
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {tok}"}).json()["username"] == "ana_lyst"


def test_analyst_cannot_upload_boundary(client):
    tok = client.post("/api/v1/auth/login", data={"username": "ana_lyst", "password": "longenough1"}).json()["access_token"]
    r = client.post("/api/v1/cities/pune/boundary", headers={"Authorization": f"Bearer {tok}"},
                    files={"file": ("x.geojson", b"{}")})
    assert r.status_code == 403
