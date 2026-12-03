"""
DBSCAN geospatial hotspot detection module using Haversine distance.
Uses scikit-learn DBSCAN + GeoPandas/Shapely when available, with a
pure-Python Haversine DBSCAN fallback so clustering works in minimal
environments as well.
"""

import math
from collections import Counter


def _haversine_km(lat1, lon1, lat2, lon2):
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


def detect_hotspots(accident_records, eps_km=0.85, min_samples=4):
    """
    Identifies dense historical accident clusters using DBSCAN
    with Haversine distance in kilometers.
    """
    if not accident_records:
        return []

    labels = None
    try:
        import numpy as np
        from sklearn.cluster import DBSCAN

        coords_rad = np.radians(
            [[float(r["latitude"]), float(r["longitude"])] for r in accident_records]
        )
        eps_rad = eps_km / 6371.0
        db = DBSCAN(eps=eps_rad, min_samples=min_samples, metric="haversine")
        labels = db.fit_predict(coords_rad).tolist()
    except ImportError:
        n = len(accident_records)
        visited = [False] * n
        labels = [-1] * n

        def region_query(idx):
            p = accident_records[idx]
            return [
                j
                for j, other in enumerate(accident_records)
                if _haversine_km(
                    float(p["latitude"]),
                    float(p["longitude"]),
                    float(other["latitude"]),
                    float(other["longitude"]),
                )
                <= eps_km
            ]

        cid = 0
        for i in range(n):
            if visited[i]:
                continue
            visited[i] = True
            neighbors = region_query(i)
            if len(neighbors) < min_samples:
                continue
            cid += 1
            labels[i] = cid - 1
            queue = list(neighbors)
            idx_q = 0
            while idx_q < len(queue):
                curr = queue[idx_q]
                idx_q += 1
                if not visited[curr]:
                    visited[curr] = True
                    curr_nb = region_query(curr)
                    if len(curr_nb) >= min_samples:
                        for nb in curr_nb:
                            if nb not in queue:
                                queue.append(nb)
                if labels[curr] == -1:
                    labels[curr] = cid - 1

    clusters = {}
    for rec, lbl in zip(accident_records, labels):
        if lbl >= 0:
            clusters.setdefault(lbl, []).append(rec)

    results = []
    for raw_id, pts in clusters.items():
        clat = sum(float(p["latitude"]) for p in pts) / len(pts)
        clon = sum(float(p["longitude"]) for p in pts) / len(pts)
        max_dist = max(
            [0.25]
            + [
                _haversine_km(clat, clon, float(p["latitude"]), float(p["longitude"]))
                for p in pts
            ]
        )
        area = math.pi * max_dist * max_dist
        density = len(pts) / max(area, 0.2)
        severe_count = sum(1 for p in pts if p.get("severity") == "Severe")

        zone_names = [
            p["location_name"].split(" Sector ")[0] for p in pts if p.get("location_name")
        ]
        zone_base = Counter(zone_names).most_common(1)[0][0] if zone_names else "Road Zone"
        dom_weather = Counter(p["weather_condition"] for p in pts).most_common(1)[0][0]
        dom_time = Counter(p["time_of_day"] for p in pts).most_common(1)[0][0]

        if len(pts) >= 16 or severe_count >= 8 or density >= 12:
            risk_level = "High Risk"
        elif len(pts) >= 8 or severe_count >= 4:
            risk_level = "Medium Risk"
        else:
            risk_level = "Low Risk"

        results.append(
            {
                "cluster_id": int(raw_id) + 1,
                "zone_name": f"{zone_base} Cluster",
                "centroid_lat": round(clat, 6),
                "centroid_lon": round(clon, 6),
                "accident_count": len(pts),
                "radius_km": round(max_dist, 2),
                "density_per_sq_km": round(density, 2),
                "dominant_weather": dom_weather,
                "dominant_time": dom_time,
                "severe_count": severe_count,
                "risk_level": risk_level,
            }
        )

    results.sort(key=lambda x: x["accident_count"], reverse=True)
    return results


def hotspots_to_geojson(hotspots):
    return {
        "type": "FeatureCollection",
        "metadata": {
            "source_type": "historical_dbscan_clustering",
            "disclaimer": "Derived from historical accident records via DBSCAN clustering.",
            "total_hotspots": len(hotspots),
        },
        "features": [
            {
                "type": "Feature",
                "geometry": {
                    "type": "Point",
                    "coordinates": [h["centroid_lon"], h["centroid_lat"]],
                },
                "properties": {**h, "layer_type": "historical_hotspot"},
            }
            for h in hotspots
        ],
    }
