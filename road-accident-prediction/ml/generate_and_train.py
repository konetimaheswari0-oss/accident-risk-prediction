"""
Deterministic synthetic dataset generator and Random Forest trainer for the
AI-Based Road Accident Risk Prediction and Hotspot Detection System.

NOTE: All records generated here are SYNTHETIC EDUCATIONAL DATA created for
academic demonstration and development. They do not represent certified
real-world traffic statistics or clinical/safety-critical probabilities.
"""

import csv
import json
import math
import os
import random
from collections import Counter

SEED = 42

# 10 realistic metro road corridors / zones (used for location-grouped validation)
CORRIDORS = [
    {
        "zone_group": "Z01_SILK_BOARD",
        "name": "Silk Board Junction",
        "lat": 12.9177,
        "lon": 77.6238,
        "road_type": "Highway",
        "base_speed": 60,
        "base_exposure": 0.85,
    },
    {
        "zone_group": "Z02_HEBBAL",
        "name": "Hebbal Flyover Interchange",
        "lat": 13.0358,
        "lon": 77.5970,
        "road_type": "Highway",
        "base_speed": 80,
        "base_exposure": 0.80,
    },
    {
        "zone_group": "Z03_KR_PURAM",
        "name": "KR Puram Cable Bridge",
        "lat": 13.0012,
        "lon": 77.6845,
        "road_type": "Highway",
        "base_speed": 70,
        "base_exposure": 0.78,
    },
    {
        "zone_group": "Z04_MARATHAHALLI",
        "name": "Marathahalli Outer Ring Rd",
        "lat": 12.9591,
        "lon": 77.7011,
        "road_type": "Urban Road",
        "base_speed": 55,
        "base_exposure": 0.72,
    },
    {
        "zone_group": "Z05_ECITY",
        "name": "Electronic City Elevated Hwy",
        "lat": 12.8452,
        "lon": 77.6602,
        "road_type": "Highway",
        "base_speed": 80,
        "base_exposure": 0.76,
    },
    {
        "zone_group": "Z06_MEKHRI",
        "name": "Mekhri Circle Underpass",
        "lat": 13.0117,
        "lon": 77.5835,
        "road_type": "Urban Road",
        "base_speed": 50,
        "base_exposure": 0.68,
    },
    {
        "zone_group": "Z07_GORAGUNTEPALYA",
        "name": "Goraguntepalya Junction",
        "lat": 13.0285,
        "lon": 77.5409,
        "road_type": "Highway",
        "base_speed": 65,
        "base_exposure": 0.75,
    },
    {
        "zone_group": "Z08_KENGERI",
        "name": "Kengeri Mysore Rd Corridor",
        "lat": 12.9081,
        "lon": 77.4828,
        "road_type": "Rural Road",
        "base_speed": 70,
        "base_exposure": 0.58,
    },
    {
        "zone_group": "Z09_INDIRANAGAR",
        "name": "Indiranagar 100ft Road",
        "lat": 12.9784,
        "lon": 77.6408,
        "road_type": "Urban Road",
        "base_speed": 45,
        "base_exposure": 0.42,
    },
    {
        "zone_group": "Z10_DEVANAHALLI",
        "name": "Yelahanka Peripheral Rd",
        "lat": 13.1007,
        "lon": 77.5963,
        "road_type": "Rural Road",
        "base_speed": 75,
        "base_exposure": 0.48,
    },
]

WEATHERS = ["Clear", "Rainy", "Foggy", "Cloudy"]
ROADS = ["Dry", "Wet", "Damaged"]
TRAFFIC_LEVELS = ["Low", "Medium", "High"]
TIMES = ["Morning", "Afternoon", "Evening", "Night"]
ROAD_TYPES = ["Highway", "Urban Road", "Rural Road"]
DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
RISK_CLASSES = ["Low Risk", "Medium Risk", "High Risk"]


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


def compute_latent_risk(weather, road, traffic, time_of_day, road_type, visibility, speed_limit, hist_freq):
    score = 6.0
    score += {"Clear": 0, "Cloudy": 5, "Rainy": 15, "Foggy": 21}[weather]
    score += {"Dry": 0, "Wet": 11, "Damaged": 17}[road]
    score += {"Low": 0, "Medium": 8, "High": 16}[traffic]
    score += {"Morning": 3, "Afternoon": 1, "Evening": 9, "Night": 14}[time_of_day]
    score += {"Urban Road": 3, "Rural Road": 6, "Highway": 9}[road_type]
    if visibility < 2.0:
        score += 16
    elif visibility < 5.0:
        score += 8
    elif visibility < 8.0:
        score += 3
    if speed_limit >= 80:
        score += 10
    elif speed_limit >= 60:
        score += 5
    score += min(hist_freq * 0.65, 16.0)
    return score


def generate_datasets(base_dir):
    rng = random.Random(SEED)
    dataset_dir = os.path.join(base_dir, "dataset")
    os.makedirs(dataset_dir, exist_ok=True)

    # 1. Generate historical accident records (240 synthetic records with spatial clusters)
    accident_rows = []
    # 210 clustered records across corridors + 30 dispersed records
    for idx in range(1, 241):
        if idx <= 210:
            weights = [28, 26, 24, 22, 20, 18, 18, 14, 20, 20]
            corridor = rng.choices(CORRIDORS, weights=weights, k=1)[0]
            # Tight cluster spread ~350-550m
            lat = round(corridor["lat"] + rng.gauss(0, 0.0028), 6)
            lon = round(corridor["lon"] + rng.gauss(0, 0.0028), 6)
            location_name = f"{corridor['name']} Sector {rng.randint(1, 5)}"
            zone_group = corridor["zone_group"]
            road_type = corridor["road_type"]
            speed_limit = corridor["base_speed"] + rng.choice([-10, 0, 0, 10])
        else:
            corridor = rng.choice(CORRIDORS)
            lat = round(12.86 + rng.uniform(0, 0.24), 6)
            lon = round(77.49 + rng.uniform(0, 0.22), 6)
            location_name = f"Connecting Segment #{idx - 210}"
            zone_group = corridor["zone_group"]
            road_type = rng.choice(ROAD_TYPES)
            speed_limit = rng.choice([40, 50, 60, 70, 80])

        weather = rng.choices(WEATHERS, weights=[32, 30, 18, 20], k=1)[0]
        if weather == "Rainy":
            road = rng.choices(ROADS, weights=[10, 65, 25], k=1)[0]
            visibility = round(rng.uniform(1.5, 6.0), 1)
        elif weather == "Foggy":
            road = rng.choices(ROADS, weights=[35, 45, 20], k=1)[0]
            visibility = round(rng.uniform(0.5, 3.0), 1)
        else:
            road = rng.choices(ROADS, weights=[60, 18, 22], k=1)[0]
            visibility = round(rng.uniform(6.0, 12.0), 1)

        traffic = rng.choices(TRAFFIC_LEVELS, weights=[22, 38, 40], k=1)[0]
        time_of_day = rng.choices(TIMES, weights=[20, 18, 32, 30], k=1)[0]
        day_of_week = rng.choice(DAYS)

        month = rng.randint(1, 12)
        day = rng.randint(1, 28)
        year = rng.choice([2024, 2025, 2026])
        if year == 2026 and month > 10:
            month = rng.randint(1, 10)
        accident_date = f"{year:04d}-{month:02d}-{day:02d}"

        accident_rows.append(
            {
                "id": idx,
                "location_name": location_name,
                "zone_group": zone_group,
                "latitude": lat,
                "longitude": lon,
                "accident_date": accident_date,
                "weather_condition": weather,
                "road_condition": road,
                "traffic_density": traffic,
                "time_of_day": time_of_day,
                "road_type": road_type,
                "visibility_km": visibility,
                "day_of_week": day_of_week,
                "speed_limit": max(30, min(120, speed_limit)),
            }
        )

    # Compute local historical frequency within 1.5 km and derive severity/risk label
    for row in accident_rows:
        nearby = sum(
            1
            for other in accident_rows
            if haversine_km(row["latitude"], row["longitude"], other["latitude"], other["longitude"]) <= 1.5
        )
        row["historical_count"] = nearby
        latent = compute_latent_risk(
            row["weather_condition"],
            row["road_condition"],
            row["traffic_density"],
            row["time_of_day"],
            row["road_type"],
            row["visibility_km"],
            row["speed_limit"],
            nearby,
        )
        if latent >= 58:
            row["severity"] = "Severe"
            row["risk_label"] = "High Risk"
        elif latent >= 38:
            row["severity"] = "Moderate"
            row["risk_label"] = "Medium Risk"
        else:
            row["severity"] = "Minor"
            row["risk_label"] = "Low Risk"

    accident_csv_path = os.path.join(dataset_dir, "accident_data.csv")
    accident_fields = [
        "id",
        "location_name",
        "zone_group",
        "latitude",
        "longitude",
        "accident_date",
        "weather_condition",
        "road_condition",
        "traffic_density",
        "time_of_day",
        "road_type",
        "visibility_km",
        "day_of_week",
        "speed_limit",
        "severity",
        "historical_count",
        "risk_label",
    ]
    with open(accident_csv_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=accident_fields)
        writer.writeheader()
        writer.writerows(accident_rows)

    # 2. Generate balanced location-time observation dataset (720 rows: accident + non-accident exposure)
    obs_rows = []
    for idx in range(1, 721):
        corridor = CORRIDORS[(idx - 1) % len(CORRIDORS)]
        # Mix corridor center observations and wider peripheral non-hotspot segments
        if idx % 3 == 0:
            lat = round(corridor["lat"] + rng.choice([-1, 1]) * rng.uniform(0.015, 0.032), 6)
            lon = round(corridor["lon"] + rng.choice([-1, 1]) * rng.uniform(0.015, 0.032), 6)
        else:
            lat = round(corridor["lat"] + rng.gauss(0, 0.0055), 6)
            lon = round(corridor["lon"] + rng.gauss(0, 0.0055), 6)

        weather = rng.choices(WEATHERS, weights=[38, 22, 16, 24], k=1)[0]
        if weather == "Rainy":
            road = rng.choices(ROADS, weights=[10, 68, 22], k=1)[0]
            visibility = round(rng.uniform(1.0, 6.5), 1)
        elif weather == "Foggy":
            road = rng.choices(ROADS, weights=[30, 45, 25], k=1)[0]
            visibility = round(rng.uniform(0.4, 3.5), 1)
        else:
            road = rng.choices(ROADS, weights=[72, 10, 18], k=1)[0]
            visibility = round(rng.uniform(6.0, 12.0), 1)

        traffic = rng.choice(TRAFFIC_LEVELS)
        time_of_day = rng.choice(TIMES)
        road_type = corridor["road_type"] if idx % 3 != 0 else rng.choice(["Urban Road", "Rural Road"])
        day_of_week = rng.choice(DAYS)
        speed_limit = max(30, min(120, corridor["base_speed"] + rng.choice([-20, -10, 0, 10, 20])))

        nearby = sum(
            1
            for a in accident_rows
            if haversine_km(lat, lon, a["latitude"], a["longitude"]) <= 1.5
        )
        latent = compute_latent_risk(
            weather, road, traffic, time_of_day, road_type, visibility, speed_limit, nearby
        ) + rng.gauss(0, 2.5)

        if latent >= 54:
            risk_level = "High Risk"
            record_type = "accident_observed" if rng.random() < 0.78 else "non_accident_exposure"
        elif latent >= 33:
            risk_level = "Medium Risk"
            record_type = "accident_observed" if rng.random() < 0.42 else "non_accident_exposure"
        else:
            risk_level = "Low Risk"
            record_type = "accident_observed" if rng.random() < 0.12 else "non_accident_exposure"

        obs_rows.append(
            {
                "observation_id": idx,
                "zone_group": corridor["zone_group"],
                "location_name": corridor["name"],
                "latitude": lat,
                "longitude": lon,
                "historical_frequency": nearby,
                "weather_condition": weather,
                "road_condition": road,
                "traffic_density": traffic,
                "time_of_day": time_of_day,
                "road_type": road_type,
                "visibility_km": visibility,
                "day_of_week": day_of_week,
                "speed_limit": speed_limit,
                "record_type": record_type,
                "risk_level": risk_level,
            }
        )

    sample_csv_path = os.path.join(dataset_dir, "sample_data.csv")
    obs_fields = list(obs_rows[0].keys())
    with open(sample_csv_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=obs_fields)
        writer.writeheader()
        writer.writerows(obs_rows)

    print(f"Generated {len(accident_rows)} accident records -> {accident_csv_path}")
    print(f"Generated {len(obs_rows)} location-time observations -> {sample_csv_path}")
    return accident_rows, obs_rows


# ---------------- Pure-Python Random Forest Trainer (Zero external deps) ----------------
FEATURE_NAMES = [
    "latitude",
    "longitude",
    "historical_frequency",
    "weather_code",
    "road_code",
    "traffic_code",
    "time_code",
    "road_type_code",
    "visibility_km",
    "day_code",
    "speed_limit",
]

WEATHER_MAP = {"Clear": 0, "Cloudy": 1, "Rainy": 2, "Foggy": 3}
ROAD_MAP = {"Dry": 0, "Wet": 1, "Damaged": 2}
TRAFFIC_MAP = {"Low": 0, "Medium": 1, "High": 2}
TIME_MAP = {"Morning": 0, "Afternoon": 1, "Evening": 2, "Night": 3}
ROAD_TYPE_MAP = {"Urban Road": 0, "Rural Road": 1, "Highway": 2}
DAY_MAP = {d: i for i, d in enumerate(DAYS)}
CLASS_TO_IDX = {c: i for i, c in enumerate(RISK_CLASSES)}


def encode_row(row):
    return [
        float(row["latitude"]),
        float(row["longitude"]),
        float(row["historical_frequency"]),
        float(WEATHER_MAP[row["weather_condition"]]),
        float(ROAD_MAP[row["road_condition"]]),
        float(TRAFFIC_MAP[row["traffic_density"]]),
        float(TIME_MAP[row["time_of_day"]]),
        float(ROAD_TYPE_MAP[row["road_type"]]),
        float(row["visibility_km"]),
        float(DAY_MAP[row["day_of_week"]]),
        float(row["speed_limit"]),
    ]


def gini_counts(counts, total):
    if total == 0:
        return 0.0
    return 1.0 - sum((c / total) ** 2 for c in counts)


def build_tree(X, y, depth, max_depth, min_samples_split, max_features, rng, importance_acc):
    counts = [0, 0, 0]
    for label in y:
        counts[label] += 1
    total = len(y)
    pred = max(range(3), key=lambda k: counts[k])

    if depth >= max_depth or total < min_samples_split or len(set(y)) == 1:
        probs = [round(c / total, 4) for c in counts]
        return {"leaf": True, "pred": pred, "probs": probs}

    n_features = len(X[0])
    feat_indices = rng.sample(range(n_features), min(max_features, n_features))
    parent_gini = gini_counts(counts, total)

    best_gain = 0.0
    best_feat = None
    best_thresh = None
    best_left_idx = None
    best_right_idx = None

    for feat in feat_indices:
        vals = sorted(set(row[feat] for row in X))
        if len(vals) <= 1:
            continue
        # Candidate thresholds (up to 16 quantiles for speed & precision)
        if len(vals) > 16:
            step = max(1, len(vals) // 16)
            candidates = [(vals[i] + vals[i + 1]) / 2.0 for i in range(0, len(vals) - 1, step)]
        else:
            candidates = [(vals[i] + vals[i + 1]) / 2.0 for i in range(len(vals) - 1)]

        for thresh in candidates:
            l_counts = [0, 0, 0]
            r_counts = [0, 0, 0]
            l_idx = []
            r_idx = []
            for i, row in enumerate(X):
                if row[feat] <= thresh:
                    l_counts[y[i]] += 1
                    l_idx.append(i)
                else:
                    r_counts[y[i]] += 1
                    r_idx.append(i)
            if not l_idx or not r_idx:
                continue
            nl, nr = len(l_idx), len(r_idx)
            weighted_gini = (nl / total) * gini_counts(l_counts, nl) + (nr / total) * gini_counts(r_counts, nr)
            gain = parent_gini - weighted_gini
            if gain > best_gain:
                best_gain = gain
                best_feat = feat
                best_thresh = round(thresh, 6)
                best_left_idx = l_idx
                best_right_idx = r_idx

    if best_feat is None or best_gain <= 1e-6:
        probs = [round(c / total, 4) for c in counts]
        return {"leaf": True, "pred": pred, "probs": probs}

    importance_acc[best_feat] += best_gain * total
    X_left = [X[i] for i in best_left_idx]
    y_left = [y[i] for i in best_left_idx]
    X_right = [X[i] for i in best_right_idx]
    y_right = [y[i] for i in best_right_idx]

    return {
        "leaf": False,
        "feature": best_feat,
        "threshold": best_thresh,
        "left": build_tree(X_left, y_left, depth + 1, max_depth, min_samples_split, max_features, rng, importance_acc),
        "right": build_tree(X_right, y_right, depth + 1, max_depth, min_samples_split, max_features, rng, importance_acc),
    }


def predict_tree(node, x):
    while not node["leaf"]:
        if x[node["feature"]] <= node["threshold"]:
            node = node["left"]
        else:
            node = node["right"]
    return node["probs"]


def train_forest(X, y, n_trees=25, max_depth=6, seed=SEED):
    rng = random.Random(seed)
    n = len(X)
    importance_acc = [0.0] * len(FEATURE_NAMES)
    trees = []
    for _ in range(n_trees):
        sample_idx = [rng.randrange(n) for _ in range(n)]
        Xs = [X[i] for i in sample_idx]
        ys = [y[i] for i in sample_idx]
        tree = build_tree(Xs, ys, 0, max_depth, 6, 4, rng, importance_acc)
        trees.append(tree)
    total_imp = sum(importance_acc) or 1.0
    importances = {
        FEATURE_NAMES[i]: round(importance_acc[i] / total_imp, 4)
        for i in range(len(FEATURE_NAMES))
    }
    return trees, importances


def predict_forest(trees, x):
    avg = [0.0, 0.0, 0.0]
    for t in trees:
        probs = predict_tree(t, x)
        for k in range(3):
            avg[k] += probs[k]
    n = len(trees)
    return [p / n for p in avg]


def evaluate_location_grouped(obs_rows):
    # 5-fold location-grouped CV (2 corridors held out per fold)
    groups = sorted(set(r["zone_group"] for r in obs_rows))
    folds = [set(groups[i : i + 2]) for i in range(0, len(groups), 2)]

    y_true_all = []
    y_pred_all = []

    for fold_idx, val_groups in enumerate(folds):
        train_rows = [r for r in obs_rows if r["zone_group"] not in val_groups]
        val_rows = [r for r in obs_rows if r["zone_group"] in val_groups]

        X_tr = [encode_row(r) for r in train_rows]
        y_tr = [CLASS_TO_IDX[r["risk_level"]] for r in train_rows]
        X_va = [encode_row(r) for r in val_rows]
        y_va = [CLASS_TO_IDX[r["risk_level"]] for r in val_rows]

        trees, _ = train_forest(X_tr, y_tr, n_trees=25, max_depth=6, seed=SEED + fold_idx)
        for x, yt in zip(X_va, y_va):
            probs = predict_forest(trees, x)
            yp = max(range(3), key=lambda k: probs[k])
            y_true_all.append(yt)
            y_pred_all.append(yp)

    cm = [[0, 0, 0] for _ in range(3)]
    for yt, yp in zip(y_true_all, y_pred_all):
        cm[yt][yp] += 1

    total = len(y_true_all)
    accuracy = sum(cm[i][i] for i in range(3)) / total
    precisions, recalls, f1s = [], [], []
    per_class = {}
    for i, cname in enumerate(RISK_CLASSES):
        tp = cm[i][i]
        fp = sum(cm[r][i] for r in range(3) if r != i)
        fn = sum(cm[i][c] for c in range(3) if c != i)
        prec = tp / (tp + fp) if (tp + fp) else 0.0
        rec = tp / (tp + fn) if (tp + fn) else 0.0
        f1 = (2 * prec * rec / (prec + rec)) if (prec + rec) else 0.0
        precisions.append(prec)
        recalls.append(rec)
        f1s.append(f1)
        per_class[cname] = {
            "precision": round(prec, 4),
            "recall": round(rec, 4),
            "f1_score": round(f1, 4),
            "support": sum(cm[i]),
        }

    # Train final model on all 720 observations
    X_all = [encode_row(r) for r in obs_rows]
    y_all = [CLASS_TO_IDX[r["risk_level"]] for r in obs_rows]
    final_trees, importances = train_forest(X_all, y_all, n_trees=25, max_depth=6, seed=SEED)

    metrics = {
        "dataset_notice": "Evaluated on synthetic educational location-time observations using 5-fold location-grouped cross-validation (2 corridors held out per fold).",
        "validation_strategy": "5-Fold Location-Grouped Cross-Validation",
        "total_observations": total,
        "class_distribution": dict(Counter(r["risk_level"] for r in obs_rows)),
        "accuracy": round(accuracy, 4),
        "macro_precision": round(sum(precisions) / 3, 4),
        "macro_recall": round(sum(recalls) / 3, 4),
        "macro_f1": round(sum(f1s) / 3, 4),
        "confusion_matrix": cm,
        "labels": RISK_CLASSES,
        "per_class": per_class,
        "feature_importances": importances,
    }

    model_bundle = {
        "model_type": "RandomForestClassifier",
        "n_estimators": len(final_trees),
        "max_depth": 6,
        "classes": RISK_CLASSES,
        "feature_names": FEATURE_NAMES,
        "encodings": {
            "weather": WEATHER_MAP,
            "road": ROAD_MAP,
            "traffic": TRAFFIC_MAP,
            "time_of_day": TIME_MAP,
            "road_type": ROAD_TYPE_MAP,
            "day_of_week": DAY_MAP,
        },
        "feature_importances": importances,
        "trees": final_trees,
    }
    return model_bundle, metrics


if __name__ == "__main__":
    base = os.path.join(os.getcwd(), "road-accident-prediction")
    models_dir = os.path.join(base, "ml", "models")
    os.makedirs(models_dir, exist_ok=True)
    _, obs_rows = generate_datasets(base)
    model_bundle, metrics = evaluate_location_grouped(obs_rows)
    with open(os.path.join(models_dir, "rf_model.json"), "w", encoding="utf-8") as f:
        json.dump(model_bundle, f)
    with open(os.path.join(models_dir, "metrics.json"), "w", encoding="utf-8") as f:
        json.dump(metrics, f, indent=2)
    print("Location-grouped CV metrics:", json.dumps({k: metrics[k] for k in ["accuracy", "macro_precision", "macro_recall", "macro_f1"]}, indent=2))
