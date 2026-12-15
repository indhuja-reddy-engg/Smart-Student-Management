# Academic Risk Prediction (Machine Learning)

Predicts a student's academic risk category from stored records.

| Category | Meaning |
| --- | --- |
| **Low risk** | Student is performing well academically. |
| **Medium risk** | Student needs academic attention and monitoring. |
| **High risk** | Student may require immediate academic intervention. |

The feature is shown as the **Academic Risk Prediction** section on the Student
Profile page (`/students/:id`). Only an **admin** or a **faculty member who
teaches the student's course** can call the prediction API. Students cannot.

## Folder layout

```
ml/
  requirements.txt               Python packages
  generate_sample_data.py        Builds the development sample dataset
  train_model.py                 Training + evaluation pipeline
  predict.py                     Prediction script called by the backend
  data/sample_student_risk_dataset.csv
  artifacts/                     Saved model, metadata, metrics (created by train_model.py)
```

## Model inputs

All inputs come from the existing MongoDB collections. No new database model is added.

| Feature | Source |
| --- | --- |
| `attendance_pct` | `Attendance` records (present + late count as attended) |
| `previous_cgpa` | `AcademicRecord` completed semesters (grade points × credits) |
| `internal_marks_pct` | `Mark` records for Internal 1 and Internal 2 |
| `assignment_submission_pct` | `Submission` vs due `Assignment` for enrolled courses |
| `subject_avg_pct` | Mean of per-course mark percentages from `Mark` |
| `lowest_subject_pct` | Lowest per-course mark percentage from `Mark` |
| `active_backlogs` | Failed or uncleared backlog subjects in `AcademicRecord` |
| `sgpa_trend` | Latest SGPA minus previous SGPA from `AcademicRecord` |

## Data limitation (important)

The project does not contain enough **labelled historical student records** to train a
production model. Real training needs past students whose final outcome is known.

For that reason `data/sample_student_risk_dataset.csv` is a **synthetic development
sample** (`source = development_sample`, 1500 rows). It exists only to build and test
the pipeline. The UI shows a warning while the model is trained on sample data.

Replace it with real records before production use. The CSV must contain the eight
feature columns above and a `risk_level` column with `low`, `medium` or `high`.
Do not keep the `source` column set to `development_sample` for real data.

## Setup

Python 3.10+ with the packages in `requirements.txt`:

```bash
pip install -r ml/requirements.txt
```

The backend runs `predict.py` with the `python` command. Set `PYTHON_BIN` in
`server/.env` if Python has another name on your machine:

```
PYTHON_BIN=python
```

## Train and evaluate

```bash
python ml/generate_sample_data.py      # rebuild the development sample (optional)
python ml/train_model.py               # train, evaluate, save artifacts
python ml/train_model.py --data path/to/real_history.csv   # train on real data
```

`train_model.py`:

1. Loads the labelled CSV and drops rows with an unknown label.
2. Splits into train/test **before** any fitting (stratified 80/20, seed 42).
3. Trains two pipelines, each with median imputation inside the pipeline so test
   data never leaks into preprocessing:
   - Random Forest (`n_estimators=300`, `max_depth=12`, balanced classes)
   - Logistic Regression (imputation + scaling + balanced classes)
4. Reports accuracy, macro precision/recall/F1, per-class scores and the
   confusion matrix.
5. Picks the model with the best combined score (accuracy + macro F1) on the
   held-out test set and saves it with `joblib`.

Outputs:

- `ml/artifacts/risk_model.joblib` — saved model pipeline
- `ml/artifacts/metadata.json` — features, class labels, training medians,
  dataset note and evaluation
- `ml/artifacts/metrics.json` — metrics for both compared models

### Current evaluation (development sample, 300 test rows)

| Model | Accuracy | Macro precision | Macro recall | Macro F1 |
| --- | --- | --- | --- | --- |
| Random Forest (selected) | 0.8433 | 0.8202 | 0.8217 | 0.82 |
| Logistic Regression | 0.8367 | 0.8195 | 0.8274 | 0.8202 |

Confusion matrix for the selected Random Forest (rows = actual, columns = predicted):

| Actual \ Predicted | low | medium | high |
| --- | --- | --- | --- |
| low | 130 | 12 | 1 |
| medium | 10 | 51 | 9 |
| high | 0 | 15 | 72 |

These scores describe the synthetic sample only. They are not a claim about
real student outcomes.

## How a prediction is made

1. `server/src/services/riskPrediction.service.js` reads the student's records
   from MongoDB and builds the eight features.
2. If the student has no attendance records **or** no assessment marks, the API
   returns `available: false` with the missing data listed. No result is invented.
3. Missing optional inputs (for example CGPA when no semester history exists) are
   filled with the training medians inside the model pipeline. The response lists
   which inputs were imputed.
4. `predict.py` runs in a single long-lived worker process (`--worker`) started by the backend, so the model loads once and later predictions take about a second. The worker restarts automatically if it stops.
5. `predict.py` returns:
   - `band` — predicted category
   - `probabilities` — probability for each category
   - `confidence` — probability of the predicted category. This is **model
     confidence in the category, not the chance that the student will fail**.
   - `risk_score` — `100 × (P(high) + 0.5 × P(medium))`, from 0 to 100
   - `factors` — per-student influence of each feature. Each feature is replaced
     with the training median and the change in risk score is measured. Positive
     impact means the student's own value raises the risk score.
6. The backend builds AI insights and intervention suggestions from the actual
   features and the model factors. The text changes with the student's data.
7. The frontend shows the overview, charts, insights and interventions, plus the
   model name and evaluation. When the model is trained on sample data, the UI
   shows a warning.

## API

`GET /api/risk/:studentId/prediction`

- Auth: Bearer token. Roles: `admin`, `faculty`.
- Faculty access is limited to students enrolled in one of their courses.
- Returns `{ success: true, data: { available, prediction, summary, charts, insights, interventions } }`.
- Errors:
  - `400` invalid student id
  - `403` faculty does not teach this student
  - `404` student not found
  - `502` prediction script failed
  - `503` model files missing (run `python ml/train_model.py`)
  - `504` prediction timed out

## Run the whole feature

```bash
# 1. Train the model (once)
pip install -r ml/requirements.txt
python ml/train_model.py

# 2. Start the API and the client as usual
cd server && npm run dev
cd client && npm run dev
```

Then sign in as `admin@college.edu` or a faculty account, open **Students**,
open one student, and scroll to **Academic Risk Prediction**.
