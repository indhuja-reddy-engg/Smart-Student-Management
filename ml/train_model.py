"""
Trains and evaluates the academic risk classifier.

Steps:
  1. Load the labelled dataset (CSV).
  2. Split into train and test sets (stratified, before any fitting).
  3. Build two pipelines with imputation inside the pipeline, so the test set
     never leaks into preprocessing:
       - Random Forest
       - Logistic Regression
  4. Evaluate accuracy, precision, recall, F1 and the confusion matrix.
  5. Save the better model and its metadata to ml/artifacts/.

Run: python ml/train_model.py
     python ml/train_model.py --data path/to/real_history.csv
"""

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    precision_recall_fscore_support,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

BASE = Path(__file__).resolve().parent
DEFAULT_DATA = BASE / "data" / "sample_student_risk_dataset.csv"
ARTIFACTS = BASE / "artifacts"

FEATURES = [
    "attendance_pct",
    "previous_cgpa",
    "internal_marks_pct",
    "assignment_submission_pct",
    "subject_avg_pct",
    "lowest_subject_pct",
    "active_backlogs",
    "sgpa_trend",
]
TARGET = "risk_level"
CLASSES = ["low", "medium", "high"]
SEED = 42


def build_models():
    random_forest = Pipeline(
        [
            ("imputer", SimpleImputer(strategy="median")),
            (
                "clf",
                RandomForestClassifier(
                    n_estimators=300,
                    max_depth=12,
                    min_samples_leaf=3,
                    class_weight="balanced",
                    random_state=SEED,
                    n_jobs=-1,
                ),
            ),
        ]
    )

    logistic = Pipeline(
        [
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
            (
                "clf",
                LogisticRegression(
                    max_iter=2000,
                    class_weight="balanced",
                    random_state=SEED,
                ),
            ),
        ]
    )

    return {"random_forest": random_forest, "logistic_regression": logistic}


def evaluate(model, x_test, y_test):
    predictions = model.predict(x_test)
    accuracy = float(accuracy_score(y_test, predictions))

    precision, recall, f1, support = precision_recall_fscore_support(
        y_test, predictions, labels=CLASSES, zero_division=0
    )
    macro_p, macro_r, macro_f1, _ = precision_recall_fscore_support(
        y_test, predictions, labels=CLASSES, average="macro", zero_division=0
    )
    matrix = confusion_matrix(y_test, predictions, labels=CLASSES)

    return {
        "accuracy": round(accuracy, 4),
        "macro_precision": round(float(macro_p), 4),
        "macro_recall": round(float(macro_r), 4),
        "macro_f1": round(float(macro_f1), 4),
        "per_class": {
            label: {
                "precision": round(float(precision[index]), 4),
                "recall": round(float(recall[index]), 4),
                "f1": round(float(f1[index]), 4),
                "support": int(support[index]),
            }
            for index, label in enumerate(CLASSES)
        },
        "confusion_matrix": {
            "labels": CLASSES,
            # Rows are the actual class, columns are the predicted class.
            "matrix": matrix.astype(int).tolist(),
        },
        "test_rows": int(len(y_test)),
    }


def main():
    parser = argparse.ArgumentParser(description="Train the academic risk model")
    parser.add_argument("--data", type=Path, default=DEFAULT_DATA, help="Labelled CSV file")
    parser.add_argument("--test-size", type=float, default=0.2)
    args = parser.parse_args()

    if not args.data.exists():
        raise SystemExit(f"Dataset not found: {args.data}")

    frame = pd.read_csv(args.data)
    missing = [name for name in FEATURES + [TARGET] if name not in frame.columns]
    if missing:
        raise SystemExit(f"Dataset is missing columns: {', '.join(missing)}")

    frame = frame.dropna(subset=[TARGET])
    frame = frame[frame[TARGET].isin(CLASSES)]
    if len(frame) < 30:
        raise SystemExit("Dataset is too small to train a reliable model (need at least 30 rows).")

    x = frame[FEATURES]
    y = frame[TARGET]

    x_train, x_test, y_train, y_test = train_test_split(
        x, y, test_size=args.test_size, random_state=SEED, stratify=y
    )

    results = {}
    trained = {}

    for name, pipeline in build_models().items():
        pipeline.fit(x_train, y_train)
        results[name] = evaluate(pipeline, x_test, y_test)
        trained[name] = pipeline

    # Pick the model with the best combined score (accuracy + macro F1) on the
    # held-out test set. A tie goes to the Random Forest.
    best_name = max(
        results,
        key=lambda name: (
            round(results[name]["accuracy"] + results[name]["macro_f1"], 6),
            results[name]["macro_f1"],
            name == "random_forest",
        ),
    )
    best_model = trained[best_name]

    # Medians from the TRAIN fold only. predict.py uses them as reference values
    # for the per-student factor explanation, so they must come from training data.
    medians = {
        name: round(float(value), 4)
        for name, value in x_train.median(numeric_only=True).items()
    }

    trained_on_sample = (
        "source" in frame.columns and (frame["source"] == "development_sample").all()
    ) or "sample" in args.data.name.lower()

    metadata = {
        "model_name": best_name,
        "classes": CLASSES,
        "features": FEATURES,
        "medians": medians,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "dataset": {
            "path": str(args.data.relative_to(BASE)) if args.data.is_relative_to(BASE) else str(args.data),
            "rows": int(len(frame)),
            "trained_on_sample": bool(trained_on_sample),
            "note": (
                "Development sample dataset for testing only. Retrain on real historical records before production use."
                if trained_on_sample
                else "Real historical student records."
            ),
        },
        "split": {"test_size": args.test_size, "random_state": SEED, "train_rows": int(len(x_train))},
        "evaluation": results[best_name],
        "models_compared": results,
    }

    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    joblib.dump(best_model, ARTIFACTS / "risk_model.joblib")
    (ARTIFACTS / "metadata.json").write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    (ARTIFACTS / "metrics.json").write_text(
        json.dumps(
            {
                "selected_model": best_name,
                "trained_on_sample": bool(trained_on_sample),
                "models": results,
            },
            indent=2,
        ),
        encoding="utf-8",
    )

    print(f"Dataset: {args.data} ({len(frame)} rows, test {len(y_test)})")
    print(f"Trained on sample data only: {trained_on_sample}")
    for name, metrics in results.items():
        print(
            f"\n{name}: accuracy={metrics['accuracy']}  macro_f1={metrics['macro_f1']}  "
            f"macro_precision={metrics['macro_precision']}  macro_recall={metrics['macro_recall']}"
        )
        print(f"  confusion matrix (rows=actual, cols=predicted) {CLASSES}:")
        for label, row in zip(CLASSES, metrics["confusion_matrix"]["matrix"]):
            print(f"    {label:6s} {row}")
    print(f"\nSelected model: {best_name}")
    print(f"Saved model to {ARTIFACTS / 'risk_model.joblib'}")


if __name__ == "__main__":
    main()
