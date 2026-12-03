"""
Reusable prediction engine for Road Accident Risk classification.
Loads the trained Joblib Random Forest model when available (or falls back
to the exported rf_model.json decision tree ensemble) and returns:
- risk_category (Low Risk, Medium Risk, High Risk)
- relative risk_score (0..100, clearly documented as a relative index)
- contributing_factors
- safety_recommendations
"""

import json
import os
from config import Config
from ml.preprocessing import RISK_CLASSES, encode_single_observation

_JOBLIB_MODEL = None
_JSON_MODEL = None


def _load_model():
    global _JOBLIB_MODEL, _JSON_MODEL
    if _JOBLIB_MODEL is None and os.path.exists(Config.MODEL_JOBLIB_PATH):
        try:
            import joblib

            _JOBLIB_MODEL = joblib.load(Config.MODEL_JOBLIB_PATH)
        except Exception:
            _JOBLIB_MODEL = None

    if _JSON_MODEL is None and os.path.exists(Config.MODEL_JSON_PATH):
        with open(Config.MODEL_JSON_PATH, encoding="utf-8") as f:
            _JSON_MODEL = json.load(f)


def _predict_json_tree(node, vec):
    while not node.get("leaf", False):
        if vec[node["feature"]] <= node["threshold"]:
            node = node["left"]
        else:
            node = node["right"]
    return node["probs"]


def predict_risk(payload):
    """
    Runs inference on a single validated observation dictionary.
    Returns risk_category, relative risk_score (0..100),
    contributing_factors, and safety_recommendations.
    """
    _load_model()
    vec = encode_single_observation(payload)

    if _JOBLIB_MODEL is not None:
        probs = _JOBLIB_MODEL.predict_proba([vec])[0]
        p_low, p_med, p_high = float(probs[0]), float(probs[1]), float(probs[2])
        model_desc = "RandomForestClassifier (scikit-learn joblib)"
    elif _JSON_MODEL is not None:
        trees = _JSON_MODEL["trees"]
        acc = [0.0, 0.0, 0.0]
        for t in trees:
            p = _predict_json_tree(t, vec)
            acc[0] += p[0]
            acc[1] += p[1]
            acc[2] += p[2]
        n = max(len(trees), 1)
        p_low, p_med, p_high = acc[0] / n, acc[1] / n, acc[2] / n
        model_desc = f"RandomForestClassifier ({n} trees)"
    else:
        raise RuntimeError("No trained model artifact found. Run ml/train_model.py first.")

    raw_score = p_low * 18 + p_med * 52 + p_high * 90
    risk_score = max(4, min(98, round(raw_score)))

    if (p_high >= p_med and p_high >= p_low and risk_score >= 62) or risk_score >= 66:
        risk_category = RISK_CLASSES[2]
    elif (p_low >= p_med and p_low >= p_high and risk_score < 38) or risk_score < 36:
        risk_category = RISK_CLASSES[0]
    else:
        risk_category = RISK_CLASSES[1]

    factors = []
    vis = float(payload["visibility_km"])
    hist = int(payload.get("historical_frequency", 0))
    speed = int(payload["speed_limit"])

    if vis < 3.0:
        factors.append(
            {
                "factor": "Low Visibility",
                "impact": "High",
                "detail": f"Visibility at {vis} km severely limits reaction time.",
            }
        )
    elif vis < 6.0:
        factors.append(
            {
                "factor": "Reduced Visibility",
                "impact": "Moderate",
                "detail": f"Visibility of {vis} km requires extra following distance.",
            }
        )

    if payload["weather_condition"] in ("Foggy", "Rainy"):
        factors.append(
            {
                "factor": f"{payload['weather_condition']} Weather",
                "impact": "High",
                "detail": f"{payload['weather_condition']} weather increases braking distance and glare.",
            }
        )

    if payload["road_condition"] in ("Damaged", "Wet"):
        factors.append(
            {
                "factor": f"{payload['road_condition']} Road Surface",
                "impact": "High" if payload["road_condition"] == "Damaged" else "Moderate",
                "detail": "Reduced pavement friction or irregular surface elevates skid risk.",
            }
        )

    if payload["traffic_density"] == "High":
        factors.append(
            {
                "factor": "High Traffic Density",
                "impact": "High",
                "detail": "Heavy congestion leaves minimal margin for emergency maneuvers.",
            }
        )

    if hist >= 12:
        factors.append(
            {
                "factor": "High Historical Incident Density",
                "impact": "High",
                "detail": f"{hist} historical synthetic incidents recorded within 1.5 km.",
            }
        )

    if payload["time_of_day"] in ("Night", "Evening"):
        factors.append(
            {
                "factor": f"{payload['time_of_day']} Driving Window",
                "impact": "High" if payload["time_of_day"] == "Night" else "Moderate",
                "detail": "Low ambient light increases hazard perception latency.",
            }
        )

    if speed >= 75:
        factors.append(
            {
                "factor": "High Posted Speed Limit",
                "impact": "Moderate",
                "detail": f"Speed limit of {speed} km/h amplifies collision severity.",
            }
        )

    if not factors:
        factors.append(
            {
                "factor": "Favorable Baseline Conditions",
                "impact": "Low",
                "detail": "Clear visibility, dry road, and moderate exposure.",
            }
        )

    recs = []
    if risk_category == "High Risk":
        recs.append("Reduce driving speed below the posted limit and avoid sudden lane changes.")
        recs.append("Maintain a 4+ second following distance for safe emergency braking.")
    elif risk_category == "Medium Risk":
        recs.append("Maintain moderate speed and keep at least a 3-second following gap.")
    else:
        recs.append("Maintain standard defensive driving practices and obey posted speed limits.")

    if payload["weather_condition"] == "Foggy" or vis < 4.0:
        recs.append("Use low-beam headlights or fog lamps and exercise caution in poor visibility.")
    if payload["road_condition"] == "Wet" or payload["weather_condition"] == "Rainy":
        recs.append("Avoid sudden braking on wet pavement to prevent hydroplaning.")
    if payload["road_condition"] == "Damaged":
        recs.append("Watch ahead for uneven pavement and reduce speed before damaged segments.")
    if payload["time_of_day"] == "Night":
        recs.append("Use appropriate headlights and stay alert for unlit crossings or fatigue.")

    return {
        "risk_category": risk_category,
        "risk_score": risk_score,
        "class_probabilities": {
            "low": round(p_low, 3),
            "medium": round(p_med, 3),
            "high": round(p_high, 3),
        },
        "contributing_factors": factors[:5],
        "safety_recommendations": list(dict.fromkeys(recs))[:5],
        "model_metadata": {
            "model_type": model_desc,
            "score_disclaimer": (
                "Relative risk index (0-100) from synthetic observations. "
                "Not a real-world accident probability."
            ),
        },
    }
