import os
from dotenv import load_dotenv
from flask import Flask, render_template

from backend.database.db import init_db
from backend.routes.dashboard_routes import dashboard_bp
from backend.routes.history_routes import history_bp
from backend.routes.map_routes import map_bp
from backend.routes.prediction_routes import prediction_bp
from backend.services.hotspot_service import compute_and_store_hotspots
from config import Config

load_dotenv()


def create_app(test_config=None):
    app = Flask(
        __name__,
        template_folder="frontend/templates",
        static_folder="frontend/static",
    )
    app.config.from_object(Config)
    if test_config:
        app.config.update(test_config)

    db_path = app.config.get("DATABASE_PATH", Config.DATABASE_PATH)
    init_db(db_path=db_path)
    compute_and_store_hotspots(db_path=db_path)

    app.register_blueprint(prediction_bp)
    app.register_blueprint(map_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(history_bp)

    @app.route("/")
    def home():
        return render_template("index.html", active_page="home")

    @app.route("/dashboard")
    def dashboard():
        return render_template("dashboard.html", active_page="dashboard")

    @app.route("/predict")
    def predict():
        return render_template("predict.html", active_page="predict")

    @app.route("/map")
    def interactive_map():
        return render_template("map.html", active_page="map")

    @app.route("/hotspots")
    def hotspots():
        return render_template("hotspots.html", active_page="hotspots")

    @app.route("/result")
    @app.route("/result/<int:pred_id>")
    def result(pred_id=None):
        return render_template("result.html", active_page="result", pred_id=pred_id)

    @app.route("/history")
    def history():
        return render_template("history.html", active_page="history")

    @app.route("/about")
    def about():
        return render_template("about.html", active_page="about")

    return app


if __name__ == "__main__":
    flask_app = create_app()
    port = int(os.environ.get("PORT", 5000))
    flask_app.run(host="0.0.0.0", port=port, debug=False)
