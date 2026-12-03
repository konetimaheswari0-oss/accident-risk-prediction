"""
Data preprocessing module for Road Accident Risk Prediction.
Cleans records, handles missing values, deduplicates observations,
encodes categorical features, and returns feature matrices and zone groups
for location-grouped validation.
"""

WEATHER_MAP = {"Clear": 0, "Cloudy": 1, "Rainy": 2, "Foggy": 3}
ROAD_MAP = {"Dry": 0, "Wet": 1, "Damaged": 2}
TRAFFIC_MAP = {"Low": 0, "Medium": 1, "High": 2}
TIME_MAP = {"Morning": 0, "Afternoon": 1, "Evening": 2, "Night": 3}
ROAD_TYPE_MAP = {"Urban Road": 0, "Rural Road": 1, "Highway": 2}
DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
DAY_MAP = {d: i for i, d in enumerate(DAYS)}
RISK_CLASSES = ["Low Risk", "Medium Risk", "High Risk"]

FEATURE_COLUMNS = [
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


def load_and_preprocess(csv_path):
    """
    Loads a balanced location-time observation CSV using pandas,
    removes duplicates, imputes missing numeric/categorical entries,
    and encodes features into numeric columns.
    """
    import pandas as pd

    df = pd.read_csv(csv_path)
    df = df.drop_duplicates()

    numeric_cols = ["latitude", "longitude", "historical_frequency", "visibility_km", "speed_limit"]
    for col in numeric_cols:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce")
            df[col] = df[col].fillna(df[col].median())

    categorical_defaults = {
        "weather_condition": "Clear",
        "road_condition": "Dry",
        "traffic_density": "Medium",
        "time_of_day": "Morning",
        "road_type": "Urban Road",
        "day_of_week": "Monday",
    }
    for col, fallback in categorical_defaults.items():
        if col in df.columns:
            mode_val = df[col].mode().iloc[0] if not df[col].mode().empty else fallback
            df[col] = df[col].fillna(mode_val)

    df = df.dropna(subset=["risk_level"])

    df["weather_code"] = df["weather_condition"].map(WEATHER_MAP).fillna(0).astype(int)
    df["road_code"] = df["road_condition"].map(ROAD_MAP).fillna(0).astype(int)
    df["traffic_code"] = df["traffic_density"].map(TRAFFIC_MAP).fillna(1).astype(int)
    df["time_code"] = df["time_of_day"].map(TIME_MAP).fillna(0).astype(int)
    df["road_type_code"] = df["road_type"].map(ROAD_TYPE_MAP).fillna(0).astype(int)
    df["day_code"] = df["day_of_week"].map(DAY_MAP).fillna(0).astype(int)

    X = df[FEATURE_COLUMNS].copy()
    y = df["risk_level"].map({c: i for i, c in enumerate(RISK_CLASSES)})
    groups = df["zone_group"] if "zone_group" in df.columns else None
    return X, y, groups, df


def encode_single_observation(payload):
    """Encodes a single prediction dictionary into the 11-feature vector."""
    return [
        float(payload["latitude"]),
        float(payload["longitude"]),
        float(payload.get("historical_frequency", 0)),
        float(WEATHER_MAP.get(payload["weather_condition"], 0)),
        float(ROAD_MAP.get(payload["road_condition"], 0)),
        float(TRAFFIC_MAP.get(payload["traffic_density"], 1)),
        float(TIME_MAP.get(payload["time_of_day"], 0)),
        float(ROAD_TYPE_MAP.get(payload["road_type"], 0)),
        float(payload["visibility_km"]),
        float(DAY_MAP.get(payload["day_of_week"], 0)),
        float(payload["speed_limit"]),
    ]
