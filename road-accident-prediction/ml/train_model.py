"""
Trains a Scikit-learn Random Forest Classifier on balanced location-time
observations (including non-accident exposure periods), evaluates using
5-fold location-grouped cross-validation to prevent spatial leakage,
and saves the trained model artifact using Joblib.
"""

import json
import os
import joblib
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    precision_recall_fscore_support,
)
from sklearn.model_selection import GroupKFold

from config import Config
from ml.preprocessing import FEATURE_COLUMNS, RISK_CLASSES, load_and_preprocess


def train_and_evaluate():
    X, y, groups, df = load_and_preprocess(Config.DATASET_OBSERVATIONS_PATH)

    clf = RandomForestClassifier(
        n_estimators=150,
        max_depth=8,
        min_samples_split=6,
        class_weight="balanced",
        random_state=42,
    )

    gkf = GroupKFold(n_splits=5)
    y_true_all = []
    y_pred_all = []

    for train_idx, val_idx in gkf.split(X, y, groups):
        clf.fit(X.iloc[train_idx], y.iloc[train_idx])
        preds = clf.predict(X.iloc[val_idx])
        y_true_all.extend(y.iloc[val_idx].tolist())
        y_pred_all.extend(preds.tolist())

    accuracy = float(accuracy_score(y_true_all, y_pred_all))
    prec, rec, f1, _ = precision_recall_fscore_support(
        y_true_all, y_pred_all, average="macro", zero_division=0
    )
    cm = confusion_matrix(y_true_all, y_pred_all).tolist()

    # Fit final model on complete dataset
    clf.fit(X, y)
    os.makedirs(os.path.dirname(Config.MODEL_JOBLIB_PATH), exist_ok=True)
    joblib.dump(clf, Config.MODEL_JOBLIB_PATH)

    importances = {
        feat: round(float(imp), 4)
        for feat, imp in zip(FEATURE_COLUMNS, clf.feature_importances_)
    }

    metrics = {
        "dataset_notice": "Evaluated on synthetic educational location-time observations using 5-fold location-grouped cross-validation.",
        "validation_strategy": "5-Fold Location-Grouped Cross-Validation",
        "total_observations": int(len(df)),
        "accuracy": round(accuracy, 4),
        "macro_precision": round(float(prec), 4),
        "macro_recall": round(float(rec), 4),
        "macro_f1": round(float(f1), 4),
        "confusion_matrix": cm,
        "labels": RISK_CLASSES,
        "feature_importances": importances,
    }
    with open(Config.METRICS_JSON_PATH, "w", encoding="utf-8") as f:
        json.dump(metrics, f, indent=2)

    print("Saved Joblib model to:", Config.MODEL_JOBLIB_PATH)
    print("Location-grouped CV Accuracy:", metrics["accuracy"])
    return metrics


if __name__ == "__main__":
    train_and_evaluate()
