from backend.database.models import get_accidents, list_hotspots, replace_hotspots
from config import Config
from ml.hotspot_detection import detect_hotspots, hotspots_to_geojson


def compute_and_store_hotspots(
    eps_km=Config.DEFAULT_EPS_KM,
    min_samples=Config.DEFAULT_MIN_SAMPLES,
    db_path=None,
):
    records = get_accidents(db_path=db_path)
    clusters = detect_hotspots(records, eps_km=eps_km, min_samples=min_samples)
    replace_hotspots(clusters, db_path=db_path)
    return clusters


def get_hotspots_geojson(eps_km=None, min_samples=None, db_path=None):
    if eps_km is not None and min_samples is not None:
        hotspots = compute_and_store_hotspots(
            eps_km=eps_km, min_samples=min_samples, db_path=db_path
        )
    else:
        hotspots = list_hotspots(db_path=db_path)
        if not hotspots:
            hotspots = compute_and_store_hotspots(db_path=db_path)

    payload = hotspots_to_geojson(hotspots)
    payload["hotspots"] = hotspots
    payload["parameters"] = {
        "eps_km": eps_km if eps_km is not None else Config.DEFAULT_EPS_KM,
        "min_samples": min_samples if min_samples is not None else Config.DEFAULT_MIN_SAMPLES,
    }
    return payload
