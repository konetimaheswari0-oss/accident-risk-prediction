import csv
import os
import sqlite3
from contextlib import contextmanager
from config import Config


@contextmanager
def get_connection(db_path=None):
    path = db_path or Config.DATABASE_PATH
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db(db_path=None):
    with get_connection(db_path) as conn:
        cursor = conn.cursor()
        cursor.executescript(
            """
            CREATE TABLE IF NOT EXISTS accident_records (
                id INTEGER PRIMARY KEY,
                location_name TEXT NOT NULL,
                zone_group TEXT NOT NULL,
                latitude REAL NOT NULL,
                longitude REAL NOT NULL,
                accident_date TEXT NOT NULL,
                weather_condition TEXT NOT NULL,
                road_condition TEXT NOT NULL,
                traffic_density TEXT NOT NULL,
                time_of_day TEXT NOT NULL,
                road_type TEXT NOT NULL,
                visibility_km REAL NOT NULL,
                day_of_week TEXT NOT NULL,
                speed_limit INTEGER NOT NULL,
                severity TEXT NOT NULL,
                historical_count INTEGER NOT NULL,
                risk_label TEXT NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE INDEX IF NOT EXISTS idx_acc_risk ON accident_records(risk_label);
            CREATE INDEX IF NOT EXISTS idx_acc_weather ON accident_records(weather_condition);
            CREATE INDEX IF NOT EXISTS idx_acc_date ON accident_records(accident_date);

            CREATE TABLE IF NOT EXISTS predictions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                location_name TEXT NOT NULL,
                latitude REAL NOT NULL,
                longitude REAL NOT NULL,
                weather_condition TEXT NOT NULL,
                road_condition TEXT NOT NULL,
                traffic_density TEXT NOT NULL,
                time_of_day TEXT NOT NULL,
                road_type TEXT NOT NULL,
                visibility_km REAL NOT NULL,
                day_of_week TEXT NOT NULL,
                speed_limit INTEGER NOT NULL,
                historical_frequency INTEGER NOT NULL DEFAULT 0,
                risk_category TEXT NOT NULL,
                risk_score INTEGER NOT NULL,
                contributing_factors TEXT NOT NULL,
                safety_recommendations TEXT NOT NULL,
                model_metadata TEXT NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE INDEX IF NOT EXISTS idx_pred_risk ON predictions(risk_category);
            CREATE INDEX IF NOT EXISTS idx_pred_created ON predictions(created_at);

            CREATE TABLE IF NOT EXISTS hotspot_records (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                cluster_id INTEGER NOT NULL,
                zone_name TEXT NOT NULL,
                centroid_lat REAL NOT NULL,
                centroid_lon REAL NOT NULL,
                accident_count INTEGER NOT NULL,
                radius_km REAL NOT NULL,
                density_per_sq_km REAL NOT NULL,
                dominant_weather TEXT NOT NULL,
                dominant_time TEXT NOT NULL,
                severe_count INTEGER NOT NULL,
                risk_level TEXT NOT NULL,
                computed_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE INDEX IF NOT EXISTS idx_hotspot_cluster ON hotspot_records(cluster_id);
            """
        )

        count = cursor.execute("SELECT COUNT(*) FROM accident_records").fetchone()[0]
        if count == 0 and os.path.exists(Config.DATASET_ACCIDENTS_PATH):
            with open(Config.DATASET_ACCIDENTS_PATH, newline="", encoding="utf-8") as f:
                reader = csv.DictReader(f)
                rows = [
                    (
                        int(r["id"]),
                        r["location_name"],
                        r["zone_group"],
                        float(r["latitude"]),
                        float(r["longitude"]),
                        r["accident_date"],
                        r["weather_condition"],
                        r["road_condition"],
                        r["traffic_density"],
                        r["time_of_day"],
                        r["road_type"],
                        float(r["visibility_km"]),
                        r["day_of_week"],
                        int(r["speed_limit"]),
                        r["severity"],
                        int(r["historical_count"]),
                        r["risk_label"],
                    )
                    for r in reader
                ]
            cursor.executemany(
                """
                INSERT INTO accident_records (
                    id, location_name, zone_group, latitude, longitude, accident_date,
                    weather_condition, road_condition, traffic_density, time_of_day,
                    road_type, visibility_km, day_of_week, speed_limit, severity,
                    historical_count, risk_label
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                rows,
            )
