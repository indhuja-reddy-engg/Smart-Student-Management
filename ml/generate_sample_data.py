"""
Builds the DEVELOPMENT SAMPLE dataset for the academic risk model.

IMPORTANT: This is synthetic sample data for development and testing only.
It is NOT real student history. A production model must be trained on real
historical student records (see ml/README.md for the CSV format).

Run: python ml/generate_sample_data.py
Output: ml/data/sample_student_risk_dataset.csv
"""

from pathlib import Path

import numpy as np
import pandas as pd

SEED = 20261215
ROWS = 1500
OUT = Path(__file__).resolve().parent / "data" / "sample_student_risk_dataset.csv"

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


def clip(values, low, high):
    return np.clip(values, low, high)


def main():
    rng = np.random.default_rng(SEED)

    # Two latent traits drive the numbers: study ability and course engagement.
    ability = rng.normal(0, 1, ROWS)
    engagement = rng.normal(0, 1, ROWS)

    attendance_pct = clip(78 + 12 * engagement + 4 * ability + rng.normal(0, 4, ROWS), 35, 100)
    assignment_submission_pct = clip(
        82 + 13 * engagement + 3 * ability + rng.normal(0, 6, ROWS), 20, 100
    )
    internal_marks_pct = clip(62 + 10 * ability + 7 * engagement + rng.normal(0, 5, ROWS), 15, 98)
    subject_avg_pct = clip(60 + 11 * ability + 5 * engagement + rng.normal(0, 5, ROWS), 10, 98)
    lowest_subject_pct = clip(subject_avg_pct - np.abs(rng.normal(9, 5, ROWS)), 5, 95)
    previous_cgpa = clip(6.8 + 1.3 * ability + 0.3 * engagement + rng.normal(0, 0.25, ROWS), 2.5, 9.8)
    sgpa_trend = clip(0.15 * ability + 0.55 * engagement + rng.normal(0, 0.7, ROWS), -3, 3)

    # Backlogs are more likely for students with low ability and low engagement.
    backlog_rate = clip(0.25 - 0.35 * ability - 0.12 * engagement, 0.02, 1.2)
    active_backlogs = rng.poisson(backlog_rate * 2.2).astype(float)

    # "Final semester outcome": 0 = passed with good standing, 1 = warned,
    # 2 = failed or near fail. The label comes from this outcome, not from simple
    # hard-coded thresholds, so the classifier has to learn the pattern.
    outcome = (
        -2.2
        + 0.045 * (attendance_pct - 75)
        + 0.55 * previous_cgpa
        + 0.05 * (internal_marks_pct - 60)
        + 0.03 * (assignment_submission_pct - 80)
        + 0.03 * (subject_avg_pct - 60)
        + 0.02 * (lowest_subject_pct - 45)
        - 0.6 * active_backlogs
        + 0.5 * sgpa_trend
        + rng.normal(0, 0.9, ROWS)
    )

    labels = np.where(outcome > 1.8, "low", np.where(outcome > -0.3, "medium", "high"))

    frame = pd.DataFrame(
        {
            "attendance_pct": np.round(attendance_pct, 1),
            "previous_cgpa": np.round(previous_cgpa, 2),
            "internal_marks_pct": np.round(internal_marks_pct, 1),
            "assignment_submission_pct": np.round(assignment_submission_pct, 1),
            "subject_avg_pct": np.round(subject_avg_pct, 1),
            "lowest_subject_pct": np.round(lowest_subject_pct, 1),
            "active_backlogs": active_backlogs,
            "sgpa_trend": np.round(sgpa_trend, 2),
            "risk_level": labels,
            "source": "development_sample",
        }
    )

    # A few blanks, so the training pipeline is exercised on missing values.
    for column in FEATURES:
        mask = rng.random(ROWS) < 0.01
        frame.loc[mask, column] = np.nan

    OUT.parent.mkdir(parents=True, exist_ok=True)
    frame.to_csv(OUT, index=False)
    print(f"Wrote {len(frame)} sample rows to {OUT}")
    print(frame["risk_level"].value_counts().reindex(["low", "medium", "high"]).to_string())


if __name__ == "__main__":
    main()
