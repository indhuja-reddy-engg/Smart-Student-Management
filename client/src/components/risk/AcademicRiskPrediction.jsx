import { useCallback } from 'react';
import Badge from '../ui/Badge';
import ProgressBar from '../ui/ProgressBar';
import StatCard from '../ui/StatCard';
import { Card, CardDescription, CardHeader, CardTitle } from '../ui/Card';
import LoadingState from '../feedback/LoadingState';
import ErrorState from '../feedback/ErrorState';
import SemesterSgpaChart from '../charts/SemesterSgpaChart';
import AttendanceTrendChart from '../charts/AttendanceTrendChart';
import SubjectPerformanceChart from '../charts/SubjectPerformanceChart';
import RiskFactorChart from '../charts/RiskFactorChart';
import useApi from '../../hooks/useApi';
import { fetchRiskPrediction } from '../../api/features.api';
import { formatPercent } from '../../lib/format';
import { cn } from '../../lib/cn';
import {
  AttendanceIcon,
  BookIcon,
  GraduationIcon,
  SparkIcon,
  TrendIcon,
  WarningIcon,
} from '../icons';

const bandStyles = {
  high: {
    badge: 'danger',
    panel: 'border-rose-200 bg-rose-50/60',
    label: 'text-rose-800',
    bar: 'danger',
  },
  medium: {
    badge: 'warning',
    panel: 'border-amber-200 bg-amber-50/60',
    label: 'text-amber-800',
    bar: 'warning',
  },
  low: {
    badge: 'success',
    panel: 'border-emerald-200 bg-emerald-50/60',
    label: 'text-emerald-800',
    bar: 'success',
  },
};

const probabilityRows = [
  { key: 'high', label: 'High risk' },
  { key: 'medium', label: 'Medium risk' },
  { key: 'low', label: 'Low risk' },
];

const valueOrDash = (value, format = formatPercent) =>
  value === null || value === undefined ? '—' : format(value);

function ProbabilityBreakdown({ probabilities = {} }) {
  return (
    <div className="space-y-2">
      <p className="eyebrow">Category probabilities</p>
      {probabilityRows.map((row) => {
        const pct = Math.round((Number(probabilities[row.key]) || 0) * 1000) / 10;
        const style = bandStyles[row.key];
        return (
          <div key={row.key} className="flex items-center gap-2">
            <span className="w-20 text-[11px] text-muted">{row.label}</span>
            <ProgressBar value={pct} tone={style.bar} className="flex-1" />
            <span className="w-12 text-right text-[11px] font-semibold text-navy-800 tabular">
              {pct}%
            </span>
          </div>
        );
      })}
    </div>
  );
}

function ChartCard({ title, description, children }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <div className="h-72 min-w-0 overflow-hidden px-3 py-4">{children}</div>
    </Card>
  );
}

/**
 * "Academic Risk Prediction" section for the Student Profile page.
 * The numbers come from GET /api/risk/:studentId/prediction, which runs the
 * trained ML model on the student's stored records.
 */
export default function AcademicRiskPrediction({ studentId }) {
  const load = useCallback(() => fetchRiskPrediction(studentId), [studentId]);
  const { data, loading, error, reload } = useApi(load);
  const result = data?.data;

  return (
    <div id="academic-risk-prediction" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Machine learning</p>
          <h2 className="mt-1 font-display text-xl font-semibold text-navy-900">
            Academic Risk Prediction
          </h2>
          <p className="mt-1 text-sm text-muted">
            Predicted from this student's attendance, marks, assignments and academic history.
          </p>
        </div>
        {result?.available && (
          <Badge variant={bandStyles[result.prediction.band]?.badge || 'neutral'} dot>
            {result.prediction.label}
          </Badge>
        )}
      </div>

      {loading && (
        <Card>
          <LoadingState rows={6} />
        </Card>
      )}

      {error && (
        <Card>
          <ErrorState
            title="Could not load the risk prediction"
            message={error}
            onRetry={reload}
          />
        </Card>
      )}

      {result && !result.available && (
        <Card>
          <CardHeader
            action={
              <Badge variant="warning" size="sm" dot>
                Prediction unavailable
              </Badge>
            }
          >
            <CardTitle>Academic Risk Overview</CardTitle>
            <CardDescription>Not enough stored records for a reliable prediction</CardDescription>
          </CardHeader>
          <div className="space-y-4 px-5 py-5">
            <div className="flex items-start gap-3 rounded-md border border-amber-200 bg-amber-50/60 px-3 py-3">
              <WarningIcon size={16} className="mt-0.5 shrink-0 text-amber-700" />
              <div>
                <p className="text-sm font-semibold text-amber-900">{result.reason}</p>
                {result.missing?.length > 0 && (
                  <p className="mt-1 text-xs text-amber-800">
                    Missing: {result.missing.join(', ')}. No result is shown because the model
                    needs both attendance records and assessment marks.
                  </p>
                )}
              </div>
            </div>

            <dl className="grid gap-x-6 sm:grid-cols-3">
              {[
                ['Attendance', formatPercent(result.summary.attendancePct)],
                ['CGPA', valueOrDash(result.summary.cgpa, (value) => value)],
                [
                  'Internal assessment marks',
                  valueOrDash(result.summary.internalMarksPct),
                ],
              ].map(([label, value]) => (
                <div key={label} className="border-b border-line/70 py-2.5">
                  <dt className="text-xs text-muted">{label}</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-navy-900 tabular">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Card>
      )}

      {result?.available && (
        <>
          {/* ---------- Academic Risk Overview ---------- */}
          <Card>
            <CardHeader>
              <CardTitle>Academic Risk Overview</CardTitle>
              <CardDescription>
                Risk category, model confidence and the key inputs behind the prediction
              </CardDescription>
            </CardHeader>

            <div className="grid gap-5 px-5 py-5 lg:grid-cols-3">
              <div
                className={cn(
                  'rounded-card border p-4',
                  bandStyles[result.prediction.band]?.panel
                )}
              >
                <p className="eyebrow">Predicted risk category</p>
                <p
                  className={cn(
                    'mt-2 font-display text-2xl font-semibold leading-tight',
                    bandStyles[result.prediction.band]?.label
                  )}
                >
                  {result.prediction.label}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-[11px] text-muted">Risk prediction score</p>
                    <p className="mt-0.5 font-display text-xl font-semibold text-navy-900 tabular">
                      {result.prediction.riskScore}
                      <span className="text-xs font-normal text-muted"> / 100</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted">Model confidence</p>
                    <p className="mt-0.5 font-display text-xl font-semibold text-navy-900 tabular">
                      {Math.round(result.prediction.confidence * 1000) / 10}%
                    </p>
                  </div>
                </div>

                <p className="mt-3 border-t border-line pt-2 text-[11px] leading-relaxed text-muted">
                  Confidence is how sure the model is about this category. It is not the
                  probability that the student will fail. The risk score combines the model's
                  probabilities for the medium and high categories.
                </p>
              </div>

              <div className="space-y-4 lg:col-span-2">
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <StatCard
                    label="Attendance"
                    value={formatPercent(result.summary.attendancePct)}
                    hint={`${result.summary.present} of ${result.summary.sessions} classes`}
                    icon={<AttendanceIcon size={16} />}
                    tone={result.summary.attendancePct < 75 ? 'danger' : 'success'}
                  />
                  <StatCard
                    label="Current CGPA"
                    value={valueOrDash(result.summary.cgpa, (value) => Number(value).toFixed(2))}
                    hint={
                      result.summary.completedSemesters > 0
                        ? `${result.summary.completedSemesters} semester${result.summary.completedSemesters === 1 ? '' : 's'} completed`
                        : 'no semester history'
                    }
                    icon={<GraduationIcon size={16} />}
                    tone={result.summary.cgpa === null ? 'navy' : result.summary.cgpa < 5 ? 'danger' : 'success'}
                  />
                  <StatCard
                    label="Internal marks"
                    value={valueOrDash(result.summary.internalMarksPct)}
                    hint={`average of ${result.summary.assessmentCount} assessment${result.summary.assessmentCount === 1 ? '' : 's'}`}
                    icon={<TrendIcon size={16} />}
                    tone={
                      result.summary.internalMarksPct === null
                        ? 'navy'
                        : result.summary.internalMarksPct < 50
                          ? 'danger'
                          : 'success'
                    }
                  />
                  <StatCard
                    label="Assignments"
                    value={valueOrDash(result.summary.assignmentSubmissionPct)}
                    hint={
                      result.summary.dueAssignments > 0
                        ? `${result.summary.submittedAssignments} of ${result.summary.dueAssignments} due submitted`
                        : 'no due assignments'
                    }
                    icon={<BookIcon size={16} />}
                    tone={
                      result.summary.assignmentSubmissionPct === null
                        ? 'navy'
                        : result.summary.assignmentSubmissionPct < 80
                          ? 'warning'
                          : 'success'
                    }
                  />
                </div>

                <ProbabilityBreakdown probabilities={result.prediction.probabilities} />
              </div>
            </div>

            {result.prediction.imputed?.length > 0 && (
              <div className="flex items-start gap-2 border-t border-line px-5 py-3 text-xs text-muted">
                <WarningIcon size={14} className="mt-0.5 shrink-0 text-amber-600" />
                <p>
                  Some inputs were not recorded and were filled with the training median before
                  prediction: {result.prediction.imputed.map((item) => item.label).join(', ')}.
                </p>
              </div>
            )}
          </Card>

          {/* ---------- Performance Visualization ---------- */}
          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard
              title="Academic performance trend"
              description="SGPA from published semester records"
            >
              {result.charts.performanceTrend.length > 0 ? (
                <SemesterSgpaChart data={result.charts.performanceTrend} />
              ) : (
                <p className="grid h-full place-items-center px-4 text-center text-sm text-muted">
                  No published semester result is recorded yet.
                </p>
              )}
            </ChartCard>

            <ChartCard
              title="Attendance trend"
              description="Monthly attendance from marked classes"
            >
              {result.charts.attendanceTrend.length > 0 ? (
                <AttendanceTrendChart data={result.charts.attendanceTrend} />
              ) : (
                <p className="grid h-full place-items-center px-4 text-center text-sm text-muted">
                  No attendance records are available yet.
                </p>
              )}
            </ChartCard>

            <ChartCard
              title="Subject-wise performance"
              description="Current assessment score as a share of the maximum for each subject"
            >
              {result.charts.subjectPerformance.length > 0 ? (
                <SubjectPerformanceChart data={result.charts.subjectPerformance} />
              ) : (
                <p className="grid h-full place-items-center px-4 text-center text-sm text-muted">
                  No subject marks are recorded yet.
                </p>
              )}
            </ChartCard>

            <Card>
              <CardHeader>
                <CardTitle>Risk factor influence</CardTitle>
                <CardDescription>
                  How each model input changes the risk score for this student
                </CardDescription>
              </CardHeader>
              <div className="max-h-72 overflow-y-auto">
                <RiskFactorChart data={result.charts.riskFactors} />
              </div>
            </Card>
          </div>

          {/* ---------- AI Insights and Interventions ---------- */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>AI Insights</CardTitle>
                <CardDescription>Explanations built from this student's data and model inputs</CardDescription>
              </CardHeader>
              <ul className="space-y-2 px-5 py-4">
                {result.insights.map((line) => (
                  <li
                    key={line}
                    className="flex items-start gap-2 rounded-md border border-line bg-canvas/40 px-3 py-2 text-sm text-navy-800"
                  >
                    <SparkIcon size={14} className="mt-1 shrink-0 text-brand-700" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Recommended Interventions</CardTitle>
                <CardDescription>Actions based on the identified risk factors</CardDescription>
              </CardHeader>
              <ol className="list-decimal space-y-2 px-9 py-4 text-sm text-navy-800">
                {result.interventions.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ol>
            </Card>
          </div>

          {/* ---------- Model note ---------- */}
          <div className="space-y-2 rounded-card border border-line bg-canvas/40 px-4 py-3 text-xs text-muted">
            <p>
              Model: {result.prediction.model.name.replace('_', ' ')}
              {result.prediction.model.evaluation && (
                <>
                  {' '}
                  · held-out test accuracy{' '}
                  {Math.round(result.prediction.model.evaluation.accuracy * 1000) / 10}% · macro
                  F1 {Math.round(result.prediction.model.evaluation.macroF1 * 1000) / 10}%
                </>
              )}
            </p>
            {result.prediction.model.trainedOnSample && (
              <p className="flex items-start gap-2 text-amber-800">
                <WarningIcon size={14} className="mt-0.5 shrink-0" />
                <span>
                  This model was trained on a development sample dataset for testing only.
                  Retrain it on real historical student records before production use
                  (python ml/train_model.py).
                </span>
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
