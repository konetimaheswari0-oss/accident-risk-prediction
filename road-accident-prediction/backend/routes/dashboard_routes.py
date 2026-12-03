import json
import os
from flask import Blueprint, current_app, jsonify
from backend.database.models import get_dashboard_summary
from config import Config

dashboard_bp = Blueprint("dashboard", __name__)


@dashboard_bp.route("/api/dashboard", methods=["GET"])
def api_dashboard():
    db_path = current_app.config.get("DATABASE_PATH")
    summary = get_dashboard_summary(db_path=db_path)

    metrics = {}
    if os.path.exists(Config.METRICS_JSON_PATH):
        with open(Config.METRICS_JSON_PATH, encoding="utf-8") as f:
            metrics = json.load(f)

    summary["model_metrics"] = metrics
    return jsonify(summary)
