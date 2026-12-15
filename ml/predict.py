"""
Predicts academic risk for one or more students with the trained model.

Reads JSON from standard input:
  {"features": {"attendance_pct": 72, "previous_cgpa": 6.4, ...}}
or
  {"students": [{"features": {...}}, ...]}

Writes one JSON object to standard output. The backend calls this script, so
there is no extra server to run and no shared state to keep in sync.

Run a quick check: python ml/predict.py --self-test
"""

import argparse
import json
import sys
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

BASE = Path(__file__).resolve().parent
ARTIFACTS = BASE / "artifacts"
MODEL_PATH = ARTIFACTS / "risk_model.joblib"
META_PATH = ARTIFACTS / "metadata.json"

# Risk score = weighted chance of being in the higher risk classes.
# HIGH contributes 100 points, MEDIUM contributes 50 points, LOW contributes 0.
WEIGHT_HIGH = 1.0
WEIGHT_MEDIUM = 0.5


def load_artifacts():
    if not MODEL_PATH.exists() or not META_PATH.exists():
        raise FileNotFoundError(
            "Model files not found in ml/artifacts. Run: python ml/train_model.py"
        )
    model = joblib.load(MODEL_PATH)
    metadata = json.loads(META_PATH.read_text(encoding="utf-8"))
    return model, metadata


def risk_score_from(probabilities):
    return 100.0 * (
        probabilities.get("high", 0.0) * WEIGHT_HIGH
        + probabilities.get("medium", 0.0) * WEIGHT_MEDIUM
    )


def predict_one(model, metadata, features):
    feature_names = metadata["features"]
    # Use the classifier's own class order (sklearn stores classes sorted).
    classes = [str(label) for label in model.classes_]
    medians = metadata["medians"]

    if not isinstance(features, dict):
        raise ValueError("features must be an object")

    row = {}
    imputed = []
    for name in feature_names:
        value = features.get(name)
        if value is None or (isinstance(value, float) and np.isnan(value)):
            row[name] = np.nan
            imputed.append(name)
            continue
        try:
            row[name] = float(value)
        except (TypeError, ValueError):
            raise ValueError(f"Feature '{name}' must be a number")

    frame = pd.DataFrame([row], columns=feature_names)
    raw_proba = model.predict_proba(frame)[0]
    probabilities = {
        label: round(float(value), 4) for label, value in zip(classes, raw_proba)
    }
    band = max(classes, key=lambda label: probabilities[label])
    confidence = probabilities[band]
    risk_score = round(risk_score_from(probabilities), 1)

    # Per-student factor explanation: replace one feature at a time with the
    # training median and measure how much the risk score changes.
    # Positive impact means the student's own value raises the risk score.
    factors = []
    for name in feature_names:
        if np.isnan(row[name]):
            continue
        ablated_row = dict(row)
        ablated_row[name] = medians[name]
        ablated_frame = pd.DataFrame([ablated_row], columns=feature_names)
        ablated_proba = model.predict_proba(ablated_frame)[0]
        ablated_probabilities = dict(zip(classes, [float(value) for value in ablated_proba]))
        impact = risk_score_from(probabilities) - risk_score_from(ablated_probabilities)
        if abs(impact) >= 0.05:
            factors.append(
                {
                    "feature": name,
                    "value": round(float(row[name]), 2),
                    "impact": round(float(impact), 1),
                    "direction": "increases_risk" if impact > 0 else "reduces_risk",
                }
            )
    factors.sort(key=lambda item: abs(item["impact"]), reverse=True)

    return {
        "band": band,
        "confidence": confidence,
        "probabilities": probabilities,
        "risk_score": risk_score,
        "factors": factors,
        "imputed_features": imputed,
    }


def main():
    parser = argparse.ArgumentParser(description="Predict academic risk")
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument(
        "--worker",
        action="store_true",
        help="Keep running and answer one JSON request per input line (used by the API).",
    )
    args = parser.parse_args()

    try:
        model, metadata = load_artifacts()

        if args.worker:
            # Long-lived mode: the model loads once, then each input line is one
            # request. The API keeps one worker process and sends JSON lines.
            for line in sys.stdin:
                line = line.strip()
                if not line:
                    continue
                request_id = None
                try:
                    payload = json.loads(line)
                    request_id = payload.get("id")
                    prediction = predict_one(model, metadata, payload.get("features", {}))
                    output = {
                        "id": request_id,
                        "ok": True,
                        "model": metadata["model_name"],
                        "prediction": prediction,
                    }
                except Exception as error:  # noqa: BLE001
                    output = {"id": request_id, "ok": False, "error": str(error)}
                sys.stdout.write(json.dumps(output) + "\n")
                sys.stdout.flush()
            return

        if args.self_test:
            sample = {
                "attendance_pct": 62,
                "previous_cgpa": 5.4,
                "internal_marks_pct": 42,
                "assignment_submission_pct": 55,
                "subject_avg_pct": 44,
                "lowest_subject_pct": 32,
                "active_backlogs": 2,
                "sgpa_trend": -0.8,
            }
            result = predict_one(model, metadata, sample)
            print(
                json.dumps(
                    {"ok": True, "model": metadata["model_name"], "prediction": result},
                    indent=2,
                )
            )
            return

        payload = json.loads(sys.stdin.read() or "{}")

        if "students" in payload and isinstance(payload["students"], list):
            predictions = [
                predict_one(model, metadata, item.get("features", {}))
                for item in payload["students"]
            ]
            output = {"ok": True, "model": metadata["model_name"], "predictions": predictions}
        elif "features" in payload:
            prediction = predict_one(model, metadata, payload["features"])
            output = {"ok": True, "model": metadata["model_name"], "prediction": prediction}
        else:
            raise ValueError("Send JSON with a 'features' object")

        print(json.dumps(output))
    except Exception as error:  # noqa: BLE001 - the caller needs a clean JSON error
        print(json.dumps({"ok": False, "error": str(error)}))
        sys.exit(1)


if __name__ == "__main__":
    main()
