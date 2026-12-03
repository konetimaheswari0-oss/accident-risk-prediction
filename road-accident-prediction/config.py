import os


class Config:
    BASE_DIR = os.path.abspath(os.path.dirname(__file__))
    SECRET_KEY = os.environ.get("FLASK_SECRET_KEY", "dev-academic-secret-key")
    DATABASE_PATH = os.environ.get(
        "DATABASE_PATH", os.path.join(BASE_DIR, "road_safety.db")
    )
    DATASET_ACCIDENTS_PATH = os.path.join(BASE_DIR, "dataset", "accident_data.csv")
    DATASET_OBSERVATIONS_PATH = os.path.join(BASE_DIR, "dataset", "sample_data.csv")
    MODEL_JOBLIB_PATH = os.path.join(BASE_DIR, "ml", "models", "random_forest_model.joblib")
    MODEL_JSON_PATH = os.path.join(BASE_DIR, "ml", "models", "rf_model.json")
    METRICS_JSON_PATH = os.path.join(BASE_DIR, "ml", "models", "metrics.json")
    OPENWEATHER_API_KEY = os.environ.get("OPENWEATHER_API_KEY", "")
    DEFAULT_EPS_KM = 0.85
    DEFAULT_MIN_SAMPLES = 4
