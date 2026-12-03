import os
import sys
import tempfile
import unittest

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from backend.database.db import init_db
from backend.database.models import get_accidents
from backend.services.prediction_service import (
    run_and_store_prediction,
    validate_prediction_payload,
)
from ml.hotspot_detection import detect_hotspots, hotspots_to_geojson
from ml.predict import predict_risk


class TestPredictionAndHotspots(unittest.TestCase):
    def setUp(self):
        self.tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
        self.tmp_db.close()
        init_db(db_path=self.tmp_db.name)

    def tearDown(self):
        if os.path.exists(self.tmp_db.name):
            os.unlink(self.tmp_db.name)

    def test_valid_high_risk_prediction(self):
        payload = {
            "location_name": "Silk Board Junction",
            "latitude": 12.9177,
            "longitude": 77.6238,
            "weather_condition": "Foggy",
            "road_condition": "Damaged",
            "traffic_density": "High",
            "time_of_day": "Night",
            "road_type": "Highway",
            "visibility_km": 1.2,
            "day_of_week": "Saturday",
            "speed_limit": 80,
            "historical_frequency": 20,
        }
        result = predict_risk(payload)
        self.assertIn(result["risk_category"], ("Low Risk", "Medium Risk", "High Risk"))
        self.assertEqual(result["risk_category"], "High Risk")
        self.assertGreaterEqual(result["risk_score"], 60)
        self.assertLessEqual(result["risk_score"], 100)
        self.assertTrue(len(result["safety_recommendations"]) >= 1)

    def test_valid_low_risk_prediction(self):
        payload = {
            "location_name": "Quiet Peripheral Segment",
            "latitude": 12.9900,
            "longitude": 77.5200,
            "weather_condition": "Clear",
            "road_condition": "Dry",
            "traffic_density": "Low",
            "time_of_day": "Afternoon",
            "road_type": "Urban Road",
            "visibility_km": 11.0,
            "day_of_week": "Tuesday",
            "speed_limit": 40,
            "historical_frequency": 0,
        }
        result = predict_risk(payload)
        self.assertEqual(result["risk_category"], "Low Risk")
        self.assertLess(result["risk_score"], 40)

    def test_invalid_coordinates_rejected(self):
        _, err = validate_prediction_payload(
            {
                "location_name": "Bad Lat",
                "latitude": 140.0,
                "longitude": 77.6,
                "weather_condition": "Clear",
                "road_condition": "Dry",
                "traffic_density": "Low",
                "time_of_day": "Morning",
                "road_type": "Urban Road",
                "visibility_km": 8.0,
                "day_of_week": "Monday",
                "speed_limit": 40,
            }
        )
        self.assertIsNotNone(err)

    def test_prediction_saved_in_sqlite(self):
        res, err = run_and_store_prediction(
            {
                "location_name": "Hebbal Flyover",
                "latitude": 13.0358,
                "longitude": 77.5970,
                "weather_condition": "Rainy",
                "road_condition": "Wet",
                "traffic_density": "High",
                "time_of_day": "Evening",
                "road_type": "Highway",
                "visibility_km": 3.5,
                "day_of_week": "Friday",
                "speed_limit": 80,
            },
            db_path=self.tmp_db.name,
        )
        self.assertIsNone(err)
        self.assertGreater(res["id"], 0)
        self.assertEqual(res["prediction"]["location_name"], "Hebbal Flyover")

    def test_dbscan_hotspot_clustering_geojson(self):
        accidents = get_accidents(db_path=self.tmp_db.name)
        clusters = detect_hotspots(accidents, eps_km=0.85, min_samples=4)
        self.assertGreater(len(clusters), 0)
        geojson = hotspots_to_geojson(clusters)
        self.assertEqual(geojson["type"], "FeatureCollection")
        self.assertEqual(len(geojson["features"]), len(clusters))


if __name__ == "__main__":
    unittest.main()
