from backend.database.models import count_nearby_accidents, get_prediction, save_prediction
from ml.predict import predict_risk

VALID_WEATHERS = {"Clear", "Rainy", "Foggy", "Cloudy"}
VALID_ROADS = {"Dry", "Wet", "Damaged"}
VALID_TRAFFIC = {"Low", "Medium", "High"}
VALID_TIMES = {"Morning", "Afternoon", "Evening", "Night"}
VALID_ROAD_TYPES = {"Highway", "Urban Road", "Rural Road"}
VALID_DAYS = {"Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"}


def validate_prediction_payload(body):
    if not isinstance(body, dict):
        return None, "Request payload must be a JSON object."

    location_name = str(body.get("location_name", "")).strip() or "Selected Road Segment"
    try:
        latitude = float(body["latitude"])
        longitude = float(body["longitude"])
        visibility_km = float(body["visibility_km"])
        speed_limit = int(float(body["speed_limit"]))
    except (KeyError, TypeError, ValueError):
        return None, "Numeric coordinates, visibility, and speed limit are required."

    if not (-90.0 <= latitude <= 90.0):
        return None, "Latitude must be between -90 and 90."
    if not (-180.0 <= longitude <= 180.0):
        return None, "Longitude must be between -180 and 180."
    if not (0.1 <= visibility_km <= 30.0):
        return None, "Visibility must be between 0.1 and 30 km."
    if not (10 <= speed_limit <= 160):
        return None, "Speed limit must be between 10 and 160 km/h."

    weather = body.get("weather_condition")
    road = body.get("road_condition")
    traffic = body.get("traffic_density")
    time_of_day = body.get("time_of_day")
    road_type = body.get("road_type")
    day_of_week = body.get("day_of_week")

    if weather not in VALID_WEATHERS:
        return None, "Invalid weather_condition."
    if road not in VALID_ROADS:
        return None, "Invalid road_condition."
    if traffic not in VALID_TRAFFIC:
        return None, "Invalid traffic_density."
    if time_of_day not in VALID_TIMES:
        return None, "Invalid time_of_day."
    if road_type not in VALID_ROAD_TYPES:
        return None, "Invalid road_type."
    if day_of_week not in VALID_DAYS:
        return None, "Invalid day_of_week."

    cleaned = {
        "location_name": location_name[:120],
        "latitude": round(latitude, 6),
        "longitude": round(longitude, 6),
        "weather_condition": weather,
        "road_condition": road,
        "traffic_density": traffic,
        "time_of_day": time_of_day,
        "road_type": road_type,
        "visibility_km": round(visibility_km, 1),
        "day_of_week": day_of_week,
        "speed_limit": speed_limit,
    }
    return cleaned, None


def run_and_store_prediction(body, db_path=None):
    cleaned, err = validate_prediction_payload(body)
    if err:
        return None, err

    hist_freq = count_nearby_accidents(
        cleaned["latitude"], cleaned["longitude"], radius_km=1.5, db_path=db_path
    )
    cleaned["historical_frequency"] = hist_freq

    ml_output = predict_risk(cleaned)
    full_record = {
        **cleaned,
        "risk_category": ml_output["risk_category"],
        "risk_score": ml_output["risk_score"],
        "contributing_factors": ml_output["contributing_factors"],
        "safety_recommendations": ml_output["safety_recommendations"],
        "model_metadata": ml_output["model_metadata"],
    }

    new_id = save_prediction(full_record, db_path=db_path)
    saved = get_prediction(new_id, db_path=db_path)
    return {
        "id": new_id,
        "prediction": saved,
        "class_probabilities": ml_output["class_probabilities"],
    }, None
