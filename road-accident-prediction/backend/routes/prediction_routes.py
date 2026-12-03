import requests
from flask import Blueprint, current_app, jsonify, request
from backend.services.prediction_service import run_and_store_prediction
from config import Config

prediction_bp = Blueprint("prediction", __name__)


@prediction_bp.route("/api/predict", methods=["POST"])
def api_predict():
    body = request.get_json(silent=True)
    db_path = current_app.config.get("DATABASE_PATH")
    result, err = run_and_store_prediction(body, db_path=db_path)
    if err:
        return jsonify({"error": err}), 400
    return jsonify(result), 201


@prediction_bp.route("/api/weather", methods=["GET"])
def api_weather():
    try:
        lat = float(request.args.get("lat", ""))
        lon = float(request.args.get("lon", ""))
    except ValueError:
        return jsonify({"error": "Valid latitude and longitude are required."}), 400

    if not (-90.0 <= lat <= 90.0 and -180.0 <= lon <= 180.0):
        return jsonify({"error": "Coordinates out of range."}), 400

    api_key = Config.OPENWEATHER_API_KEY.strip()
    if not api_key:
        return jsonify(
            {
                "configured": False,
                "mode": "manual",
                "message": "No OPENWEATHER_API_KEY configured. Manual weather entry remains active.",
            }
        )

    try:
        resp = requests.get(
            "https://api.openweathermap.org/data/2.5/weather",
            params={"lat": round(lat, 4), "lon": round(lon, 4), "units": "metric", "appid": api_key},
            timeout=5,
        )
        resp.raise_for_status()
        data = resp.json()
        raw_main = (data.get("weather", [{}])[0].get("main") or "Clear").lower()
        mapped = "Clear"
        if any(k in raw_main for k in ("rain", "drizzle", "thunder")):
            mapped = "Rainy"
        elif any(k in raw_main for k in ("fog", "mist", "haze")):
            mapped = "Foggy"
        elif "cloud" in raw_main:
            mapped = "Cloudy"

        vis_m = data.get("visibility")
        vis_km = round(max(0.2, min(15.0, float(vis_m) / 1000.0)), 1) if vis_m else 10.0
        return jsonify(
            {
                "configured": True,
                "mode": "live",
                "location_label": data.get("name"),
                "temperature_c": round(data.get("main", {}).get("temp", 25)),
                "raw_condition": data.get("weather", [{}])[0].get("description", mapped),
                "weather_condition": mapped,
                "visibility_km": vis_km,
            }
        )
    except Exception:
        return (
            jsonify(
                {
                    "configured": True,
                    "mode": "manual",
                    "error": "Weather provider unavailable. Please select conditions manually.",
                }
            ),
            502,
        )
