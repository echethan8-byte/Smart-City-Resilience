import pytest
from shapely.geometry import Point, shape


@pytest.mark.parametrize("city", ["delhi", "bengaluru", "pune"])
def test_cells_inside_boundary(client, auth, city):
    b = client.get(f"/api/v1/cities/{city}/boundary", headers=auth).json()
    poly = shape(b["features"][0]["geometry"]).buffer(0.01)
    layer = client.get(f"/api/v1/spatial/{city}/layer?index=ndvi&year=2022", headers=auth).json()
    assert len(layer["features"]) > 50
    assert all(poly.contains(shape(f["geometry"]).centroid) for f in layer["features"])


def test_hotspots_and_morans(client, auth):
    h = client.get("/api/v1/spatial/delhi/hotspots?year=2022", headers=auth).json()
    assert sum(h["properties"]["counts"].values()) == len(h["features"])
    s = client.get("/api/v1/spatial/delhi/statistics?year=2022", headers=auth).json()
    assert s["morans_i"]["lst"]["morans_i"] > 0.2   # urban heat is spatially clustered


def test_vulnerability_and_timeseries(client, auth):
    v = client.get("/api/v1/vulnerability/bengaluru?year=2022", headers=auth).json()
    assert sum(v["class_counts"].values()) > 0
    f = client.get("/api/v1/timeseries/bengaluru/forecast?variable=lst&horizon=3", headers=auth).json()
    assert len(f["forecast"]) == 3
    c = client.get("/api/v1/timeseries/delhi/change?year_from=2015&year_to=2024", headers=auth).json()
    assert c["cells_compared"] > 0
