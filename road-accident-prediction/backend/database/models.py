import json
import math
from backend.database.db import get_connection


def haversine_km(lat1, lon1, lat2, lon2):
    r = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(dlon / 2) ** 2
    )
    return 2 * r * math.asin(math.sqrt(a))


def count_nearby_accidents(latitude, longitude, radius_km=1.5, db_path=None):
    with get_connection(db_path) as conn:
        rows = conn.execute("SELECT latitude, longitude FROM accident_records").fetchall()
    return sum(
        1
        for r in rows
        if haversine_km(latitude, longitude, float(r["latitude"]), float(r["longitude"]))
        <= radius_km
    )


def get_accidents(risk=None, weather=None, start_date=None, end_date=None, db_path=None):
    clauses = []
    params = []
    if risk and risk != "All":
        clauses.append("risk_label = ?")
        params.append(risk)
    if weather and weather != "All":
        clauses.append("weather_condition = ?")
        params.append(weather)
    if start_date:
        clauses.append("accident_date >= ?")
        params.append(start_date)
    if end_date:
        clauses.append("accident_date <= ?")
        params.append(end_date)

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    with get_connection(db_path) as conn:
        rows = conn.execute(
            f"SELECT * FROM accident_records {where_sql} ORDER BY accident_date DESC",
            params,
        ).fetchall()
    return [dict(r) for r in rows]


def save_prediction(payload, db_path=None):
    with get_connection(db_path) as conn:
        cur = conn.execute(
            """
            INSERT INTO predictions (
                location_name, latitude, longitude, weather_condition, road_condition,
                traffic_density, time_of_day, road_type, visibility_km, day_of_week,
                speed_limit, historical_frequency, risk_category, risk_score,
                contributing_factors, safety_recommendations, model_metadata
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                payload["location_name"],
                payload["latitude"],
                payload["longitude"],
                payload["weather_condition"],
                payload["road_condition"],
                payload["traffic_density"],
                payload["time_of_day"],
                payload["road_type"],
                payload["visibility_km"],
                payload["day_of_week"],
                payload["speed_limit"],
                payload["historical_frequency"],
                payload["risk_category"],
                payload["risk_score"],
                json.dumps(payload["contributing_factors"]),
                json.dumps(payload["safety_recommendations"]),
                json.dumps(payload["model_metadata"]),
            ),
        )
        return cur.lastrowid


def _hydrate_prediction(row):
    item = dict(row)
    for key in ("contributing_factors", "safety_recommendations", "model_metadata"):
        if isinstance(item.get(key), str):
            try:
                item[key] = json.loads(item[key])
            except ValueError:
                item[key] = []
    return item


def list_predictions(q=None, risk=None, date_str=None, db_path=None):
    clauses = []
    params = []
    if q:
        clauses.append("LOWER(location_name) LIKE ?")
        params.append(f"%{q.strip().lower()}%")
    if risk and risk != "All":
        clauses.append("risk_category = ?")
        params.append(risk)
    if date_str:
        clauses.append("substr(created_at, 1, 10) = ?")
        params.append(date_str.strip())

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    with get_connection(db_path) as conn:
        rows = conn.execute(
            f"SELECT * FROM predictions {where_sql} ORDER BY id DESC", params
        ).fetchall()
    return [_hydrate_prediction(r) for r in rows]


def get_prediction(pred_id, db_path=None):
    with get_connection(db_path) as conn:
        row = conn.execute(
            "SELECT * FROM predictions WHERE id = ?", (pred_id,)
        ).fetchone()
    return _hydrate_prediction(row) if row else None


def delete_prediction(pred_id, db_path=None):
    with get_connection(db_path) as conn:
        cur = conn.execute("DELETE FROM predictions WHERE id = ?", (pred_id,))
        return cur.rowcount > 0


def clear_predictions(db_path=None):
    with get_connection(db_path) as conn:
        conn.execute("DELETE FROM predictions")


def replace_hotspots(hotspots, db_path=None):
    with get_connection(db_path) as conn:
        conn.execute("DELETE FROM hotspot_records")
        conn.executemany(
            """
            INSERT INTO hotspot_records (
                cluster_id, zone_name, centroid_lat, centroid_lon, accident_count,
                radius_km, density_per_sq_km, dominant_weather, dominant_time,
                severe_count, risk_level
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                (
                    h["cluster_id"],
                    h["zone_name"],
                    h["centroid_lat"],
                    h["centroid_lon"],
                    h["accident_count"],
                    h["radius_km"],
                    h["density_per_sq_km"],
                    h["dominant_weather"],
                    h["dominant_time"],
                    h["severe_count"],
                    h["risk_level"],
                )
                for h in hotspots
            ],
        )


def list_hotspots(db_path=None):
    with get_connection(db_path) as conn:
        rows = conn.execute(
            "SELECT * FROM hotspot_records ORDER BY accident_count DESC"
        ).fetchall()
    return [dict(r) for r in rows]


def get_dashboard_summary(db_path=None):
    with get_connection(db_path) as conn:
        total_acc = conn.execute("SELECT COUNT(*) FROM accident_records").fetchone()[0]
        total_pred = conn.execute("SELECT COUNT(*) FROM predictions").fetchone()[0]
        low_pred = conn.execute(
            "SELECT COUNT(*) FROM predictions WHERE risk_category = 'Low Risk'"
        ).fetchone()[0]
        med_pred = conn.execute(
            "SELECT COUNT(*) FROM predictions WHERE risk_category = 'Medium Risk'"
        ).fetchone()[0]
        high_pred = conn.execute(
            "SELECT COUNT(*) FROM predictions WHERE risk_category = 'High Risk'"
        ).fetchone()[0]
        total_hs = conn.execute("SELECT COUNT(*) FROM hotspot_records").fetchone()[0]

        dist = [
            dict(r)
            for r in conn.execute(
                "SELECT risk_label AS label, COUNT(*) AS count FROM accident_records GROUP BY risk_label"
            ).fetchall()
        ]
        weather = [
            dict(r)
            for r in conn.execute(
                "SELECT weather_condition AS label, COUNT(*) AS count FROM accident_records GROUP BY weather_condition ORDER BY count DESC"
            ).fetchall()
        ]
        time_rows = [
            dict(r)
            for r in conn.execute(
                "SELECT time_of_day AS label, COUNT(*) AS count FROM accident_records GROUP BY time_of_day"
            ).fetchall()
        ]
        road_rows = [
            dict(r)
            for r in conn.execute(
                "SELECT road_type AS label, COUNT(*) AS count FROM accident_records GROUP BY road_type ORDER BY count DESC"
            ).fetchall()
        ]
        recent = [
            _hydrate_prediction(r)
            for r in conn.execute(
                "SELECT * FROM predictions ORDER BY id DESC LIMIT 6"
            ).fetchall()
        ]

    return {
        "kpis": {
            "total_accidents": total_acc,
            "total_predictions": total_pred,
            "low_risk_predictions": low_pred,
            "medium_risk_predictions": med_pred,
            "high_risk_predictions": high_pred,
            "identified_hotspots": total_hs,
        },
        "charts": {
            "accident_distribution": dist,
            "weather_analysis": weather,
            "time_analysis": time_rows,
            "road_type_analysis": road_rows,
        },
        "recent_predictions": recent,
    }
