from flask import Blueprint, current_app, jsonify, request
from backend.database.models import (
    clear_predictions,
    delete_prediction,
    get_prediction,
    list_predictions,
)

history_bp = Blueprint("history", __name__)


@history_bp.route("/api/history", methods=["GET"])
def api_history_list():
    db_path = current_app.config.get("DATABASE_PATH")
    q = request.args.get("q")
    risk = request.args.get("risk")
    date_str = request.args.get("date")
    records = list_predictions(q=q, risk=risk, date_str=date_str, db_path=db_path)
    return jsonify({"records": records, "total": len(records)})


@history_bp.route("/api/history/<int:pred_id>", methods=["GET"])
def api_history_detail(pred_id):
    db_path = current_app.config.get("DATABASE_PATH")
    record = get_prediction(pred_id, db_path=db_path)
    if not record:
        return jsonify({"error": "Prediction record not found."}), 404
    return jsonify({"record": record})


@history_bp.route("/api/history/<int:pred_id>", methods=["DELETE"])
def api_history_delete(pred_id):
    db_path = current_app.config.get("DATABASE_PATH")
    deleted = delete_prediction(pred_id, db_path=db_path)
    if not deleted:
        return jsonify({"error": "Prediction record not found."}), 404
    return jsonify({"deleted": True, "id": pred_id})


@history_bp.route("/api/history", methods=["DELETE"])
def api_history_clear():
    db_path = current_app.config.get("DATABASE_PATH")
    clear_predictions(db_path=db_path)
    return jsonify({"cleared": True})
