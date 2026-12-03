# AI-Based Road Accident Risk Prediction and Hotspot Detection System (RoadGuard AI)

## 1. Project Introduction
RoadGuard AI is an academic decision-support web application designed to identify potentially accident-prone road corridors and estimate relative road-segment risk using historical accident data, geospatial coordinates, traffic density, road surface state, weather, visibility, and time-of-day conditions.

> **Educational Notice:** This system is an educational decision-support prototype powered by a **synthetic demonstration dataset**. It is not a certified real-time traffic warning system, and its 0–100 relative risk score does not represent a real-world accident probability.

---

## 2. Problem Statement
Traffic accidents disproportionately cluster around specific intersections, high-speed interchanges, and adverse visibility windows. Standard static spreadsheets fail to surface spatial density patterns or evaluate how environmental factors combine to elevate situational risk.

## 3. Project Objectives
- Classify relative road-segment risk into **Low Risk**, **Medium Risk**, and **High Risk**.
- Compute a calibrated **0–100 relative risk score** accompanied by contributing factors and road safety recommendations.
- Detect high-density historical accident zones using **DBSCAN geospatial clustering**.
- Visualize historical records, density heatmaps, marker clusters, and hotspots on an interactive **Leaflet.js + OpenStreetMap** interface.
- Persist predictions and analytical metrics in **SQLite** with full search, filtering, and history management.

## 4. Key Features
- **Home Overview:** Project goals, workflow pipeline, capabilities, and technology overview.
- **Analytics Dashboard:** Live KPI totals and interactive **Chart.js** graphs (risk distribution, weather analysis, time-of-day analysis, road-type analysis).
- **Risk Prediction Studio:** 11-field validated input form, coordinate picker map, corridor presets, and optional live weather lookup (`OPENWEATHER_API_KEY`).
- **Interactive Accident Map:** OpenStreetMap + GeoJSON layers, Nominatim place search, draggable pin, marker clustering, density heatmap, risk/weather/date filters, and *"Predict Risk at This Location"* coordinate transfer.
- **DBSCAN Hotspot Detection:** Tunable spatial radius (`eps` in km) and minimum cluster samples (`minPts`), density metrics (`accidents / km²`), and GeoJSON output clearly separated from point predictions.
- **Prediction Results & History:** Detailed risk factor breakdown, driving recommendations, searchable SQLite history, individual deletion, and history clearing.

## 5. Technology Stack
- **Frontend:** HTML5, CSS3, Bootstrap 5, JavaScript, Chart.js (plus React/Tailwind workspace preview)
- **Maps & GIS:** Leaflet.js, OpenStreetMap, GeoJSON, Leaflet.markercluster, Leaflet.heat, GeoPandas, Shapely
- **Backend:** Python 3, Flask REST APIs (and Express/TypeScript live preview bridge)
- **Machine Learning:** Pandas, NumPy, Scikit-learn (`RandomForestClassifier`, `DBSCAN`), Joblib
- **Database:** SQLite (`accident_records`, `predictions`, `hotspot_records`)

## 6. System Architecture
```
[Browser UI: Leaflet + Chart.js + Forms]
               │  REST / GeoJSON (JSON)
               ▼
[Backend Routes: /api/predict, /api/accidents, /api/hotspots, /api/dashboard, /api/history]
       │                       │
       ▼                       ▼
[ML & GIS Engine]       [SQLite Database]
 - Random Forest         - accident_records
 - DBSCAN Clustering     - predictions
 - Haversine Proximity   - hotspot_records
```

## 7. Folder Structure
```
road-accident-prediction/
├── app.py
├── config.py
├── requirements.txt
├── README.md
├── .env.example
├── .gitignore
├── frontend/
│   ├── templates/
│   │   ├── base.html, index.html, dashboard.html, predict.html,
│   │   ├── map.html, hotspots.html, result.html, history.html, about.html
│   └── static/
│       ├── css/style.css
│       ├── js/{main.js, map.js, prediction.js, charts.js}
│       └── images/
├── backend/
│   ├── routes/{prediction_routes.py, map_routes.py, dashboard_routes.py, history_routes.py}
│   ├── services/{prediction_service.py, hotspot_service.py}
│   └── database/{db.py, models.py}
├── ml/
│   ├── preprocessing.py
│   ├── train_model.py
│   ├── predict.py
│   ├── hotspot_detection.py
│   ├── generate_and_train.py
│   └── models/{rf_model.json, metrics.json}
├── dataset/
│   ├── accident_data.csv
│   └── sample_data.csv
└── tests/
    ├── test_prediction.py
    └── test_routes.py
```

## 8. Beginner-Friendly Explanation of Major Python Files
- `app.py`: Starts the Flask web server, initializes SQLite tables and DBSCAN hotspots, and connects HTML pages with backend API blueprints.
- `config.py`: Holds file paths, optional `OPENWEATHER_API_KEY`, and default DBSCAN clustering parameters.
- `backend/database/db.py`: Opens SQLite connections safely, creates the `accident_records`, `predictions`, and `hotspot_records` tables, and imports the CSV dataset on first launch.
- `backend/database/models.py`: Contains reusable parameterized SQL queries for reading accidents, saving predictions, filtering history, and computing dashboard statistics.
- `ml/preprocessing.py`: Cleans missing values, removes duplicates, encodes weather/road/traffic text labels into numbers, and prepares feature vectors.
- `ml/train_model.py`: Trains a Scikit-learn `RandomForestClassifier` with 5-fold location-grouped cross-validation (`GroupKFold`) and saves the model using `joblib`.
- `ml/predict.py`: Loads the trained model, scores a new road observation from 0 to 100, identifies top contributing factors, and builds safety recommendations.
- `ml/hotspot_detection.py`: Runs DBSCAN spatial clustering using Haversine kilometer distances to identify dense historical accident zones and formats them as GeoJSON.
- `backend/services/prediction_service.py` & `hotspot_service.py`: Coordinate input validation, spatial frequency counting, ML calls, and database saving so route files stay clean.

## 9. Database Design (SQLite)
1. **`accident_records`**: Stores historical synthetic accident logs (`latitude`, `longitude`, `accident_date`, `weather_condition`, `road_condition`, `traffic_density`, `time_of_day`, `road_type`, `visibility_km`, `speed_limit`, `severity`, `risk_label`).
2. **`predictions`**: Stores user-submitted prediction inputs alongside the predicted `risk_category`, `risk_score`, JSON `contributing_factors`, and `safety_recommendations`.
3. **`hotspot_records`**: Stores DBSCAN cluster centroids (`centroid_lat`, `centroid_lon`, `accident_count`, `radius_km`, `density_per_sq_km`, `dominant_weather`, `dominant_time`, `severe_count`).

## 10. Dataset & Machine Learning Methodology
- **`dataset/accident_data.csv`** (240 rows): Synthetic historical accident records distributed across 10 metro corridors plus dispersed road segments for DBSCAN clustering.
- **`dataset/sample_data.csv`** (720 rows): Balanced location-time observations containing both `accident_observed` and `non_accident_exposure` periods across `Low Risk`, `Medium Risk`, and `High Risk` labels.
- **Validation:** Uses **5-Fold Location-Grouped Cross-Validation** (`zone_group`) so corridors held out in validation do not leak spatial proximity from training splits. Evaluation tracks Accuracy, Macro Precision, Macro Recall, Macro F1-Score, and Confusion Matrix.

## 11. Installation, Training & Execution Commands
```bash
# 1. Navigate to the Flask project folder
cd road-accident-prediction

# 2. Create and activate virtual environment
python3 -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate

# 3. Install Python dependencies
pip install -r requirements.txt

# 4. Generate synthetic datasets and train the Scikit-learn Random Forest model
python ml/generate_and_train.py
python ml/train_model.py

# 5. Run the Flask web server
python app.py
# Open http://127.0.0.1:5000

# 6. Run unit & integration tests
python -m unittest discover -s tests -v
```

## 12. API Documentation
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/predict` | Validates 11 inputs, runs Random Forest inference, saves to SQLite, returns score & recommendations. |
| `GET` | `/api/accidents` | Returns historical accident records as GeoJSON (`risk`, `weather`, `startDate`, `endDate` filters). |
| `GET` | `/api/hotspots` | Returns DBSCAN cluster centroids and densities as GeoJSON (`eps`, `minPts` query params). |
| `GET` | `/api/dashboard` | Returns KPI counts, Chart.js distributions, recent predictions, and CV metrics. |
| `GET` | `/api/history` | Lists saved predictions (`q`, `risk`, `date` filters). |
| `GET` | `/api/history/<id>` | Returns a single saved prediction record. |
| `DELETE` | `/api/history/<id>` | Deletes a single saved prediction record. |
| `DELETE` | `/api/history` | Clears all prediction history records. |
| `GET` | `/api/weather` | Optional OpenWeatherMap lookup when `OPENWEATHER_API_KEY` is configured. |

## 13. GitHub 3-Branch Development Workflow
Organize development across three feature branches before integrating into `main`:
```bash
# Initialize repository on main
git init
git checkout -b main
git add .env.example .gitignore README.md requirements.txt config.py
git commit -m "chore: initial project structure and configuration"

# 1. ML Model branch
git checkout -b ml-model
git add dataset/ ml/
git commit -m "feat(ml): add synthetic datasets, preprocessing, Random Forest, and DBSCAN"

# 2. Backend branch
git checkout -b backend main
git add app.py backend/ tests/
git commit -m "feat(backend): add SQLite schema, services, Flask REST APIs, and tests"

# 3. Frontend branch
git checkout -b frontend main
git add frontend/
git commit -m "feat(frontend): add Bootstrap templates, Chart.js dashboard, and Leaflet map"

# Merge all branches sequentially into main
git checkout main
git merge --no-ff ml-model -m "Merge ml-model into main"
git merge --no-ff backend -m "Merge backend into main"
git merge --no-ff frontend -m "Merge frontend into main"
```

## 14. Limitations & Future Enhancements
- **Limitations:** Relies on synthetic educational data; relative risk scores are not real-world probabilities; real-world weather requires an optional OpenWeatherMap API key.
- **Future Enhancements:** Integrate real municipal crash registries, live traffic speed feeds, temporal seasonal ARIMA/LSTM forecasting, and automated PDF safety audit exports.
