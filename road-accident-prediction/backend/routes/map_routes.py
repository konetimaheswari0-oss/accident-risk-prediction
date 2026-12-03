from flask import Blueprint, current_app, jsonify, request
from backend.database.models import get_accidents
from backend.services.hotspot_service import get_hotspots_geojson

map_bp = Blueprint("map", __name__)


@map_bp.route("/api/accidents", methods=["GET"])
def api_accidents():
    db_path = current_app.config.get("DATABASE_PATH")
    risk = request.args.get("risk")
    weather = request.args.get("weather")
    start_date = request.args.get("startDate")
    end_date = request.args.get("endDate")

    rows = get_accidents(
        risk=risk,
        weather=weather,
        start_date=start_date,
        end_date=end_date,
        db_path=db_path,
    )

    return jsonify(
        {
            "type": "FeatureCollection",
            "metadata": {
                "source_type": "synthetic_historical_records",
                "total_features": len(rows),
            },
            "features": [
                {
                    "type": "Feature",
                    "geometry": {
                        "type": "Point",
                        "coordinates": [r["longitude"], r["latitude"]],
                    },
                    "properties": r,
                }
                for r in rows
            ],
        }
    )


@map_bp.route("/api/hotspots", methods=["GET"])
def api_hotspots():
    db_path = current_app.config.get("DATABASE_PATH")
    eps_raw = request.args.get("eps")
    min_raw = request.args.get("minPts")

    eps = None
    min_pts = None
    if eps_raw and min_raw:
        try:
            eps_val = float(eps_raw)
            min_val = int(min_raw)
            if 0.2 <= eps_val <= 5.0 and 2 <= min_val <= 20:
                eps = eps_val
                min_pts = min_val
        except ValueError:
            pass

    payload = get_hotspots_geojson(eps_km=eps, min_samples=min_pts, db_path=db_path)
    return jsonify(payload)
