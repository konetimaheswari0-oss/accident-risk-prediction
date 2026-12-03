import os
import sys
import tempfile
import unittest

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

try:
    import flask  # noqa: F401
    from app import create_app

    FLASK_AVAILABLE = True
except ImportError:
    FLASK_AVAILABLE = False

from backend.database.db import init_db
from backend.database.models import (
    clear_predictions,
    delete_prediction,
    get_dashboard_summary,
    list_predictions,
)
from backend.services.hotspot_service import get_hotspots_geojson
from backend.services.prediction_service import run_and_store_prediction


class TestDatabaseAndServiceRoutes(unittest.TestCase):
    def setUp(self):
        self.tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
        self.tmp_db.close()
        init_db(db_path=self.tmp_db.name)

    def tearDown(self):
        if os.path.exists(self.tmp_db.name):
            os.unlink(self.tmp_db.name)

    def test_history_crud_and_dashboard_summary(self):
        res, err = run_and_store_prediction(
            {
                "location_name": "KR Puram Bridge",
                "latitude": 13.0012,
                "longitude": 77.6845,
                "weather_condition": "Cloudy",
                "road_condition": "Dry",
                "traffic_density": "Medium",
                "time_of_day": "Morning",
                "road_type": "Highway",
                "visibility_km": 7.5,
                "day_of_week": "Wednesday",
                "speed_limit": 70,
            },
            db_path=self.tmp_db.name,
        )
        self.assertIsNone(err)
        pred_id = res["id"]

        rows = list_predictions(q="KR Puram", db_path=self.tmp_db.name)
        self.assertEqual(len(rows), 1)

        hotspots = get_hotspots_geojson(db_path=self.tmp_db.name)
        self.assertEqual(hotspots["type"], "FeatureCollection")

        summary = get_dashboard_summary(db_path=self.tmp_db.name)
        self.assertEqual(summary["kpis"]["total_predictions"], 1)
        self.assertGreater(summary["kpis"]["total_accidents"], 0)

        self.assertTrue(delete_prediction(pred_id, db_path=self.tmp_db.name))
        self.assertEqual(len(list_predictions(db_path=self.tmp_db.name)), 0)

        clear_predictions(db_path=self.tmp_db.name)
        self.assertEqual(len(list_predictions(db_path=self.tmp_db.name)), 0)


@unittest.skipUnless(FLASK_AVAILABLE, "Flask not installed in minimal container")
class TestFlaskEndpoints(unittest.TestCase):
    def setUp(self):
        self.tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
        self.tmp_db.close()
        self.app = create_app({"TESTING": True, "DATABASE_PATH": self.tmp_db.name})
        self.client = self.app.test_client()

    def tearDown(self):
        if os.path.exists(self.tmp_db.name):
            os.unlink(self.tmp_db.name)

    def test_pages_and_api_endpoints(self):
        for route in ("/", "/dashboard", "/predict", "/map", "/hotspots", "/history", "/about"):
            resp = self.client.get(route)
            self.assertEqual(resp.status_code, 200)

        acc_resp = self.client.get("/api/accidents")
        self.assertEqual(acc_resp.status_code, 200)
        self.assertEqual(acc_resp.get_json()["type"], "FeatureCollection")

        hs_resp = self.client.get("/api/hotspots")
        self.assertEqual(hs_resp.status_code, 200)

        pred_resp = self.client.post(
            "/api/predict",
            json={
                "location_name": "Marathahalli",
                "latitude": 12.9591,
                "longitude": 77.7011,
                "weather_condition": "Rainy",
                "road_condition": "Wet",
                "traffic_density": "High",
                "time_of_day": "Evening",
                "road_type": "Urban Road",
                "visibility_km": 3.0,
                "day_of_week": "Thursday",
                "speed_limit": 50,
            },
        )
        self.assertEqual(pred_resp.status_code, 201)
        pid = pred_resp.get_json()["id"]

        hist_resp = self.client.get(f"/api/history/{pid}")
        self.assertEqual(hist_resp.status_code, 200)

        del_resp = self.client.delete(f"/api/history/{pid}")
        self.assertEqual(del_resp.status_code, 200)


if __name__ == "__main__":
    unittest.main()
