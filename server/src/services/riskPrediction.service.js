import Student from '../models/Student.js';
import Attendance from '../models/Attendance.js';
import Mark from '../models/Mark.js';
import Assignment from '../models/Assignment.js';
import Submission from '../models/Submission.js';
import AcademicRecord from '../models/AcademicRecord.js';
import { ATTENDANCE_THRESHOLD, percentage } from '../utils/academic.js';
import { sgpaOf } from './academicHistory.service.js';
import { modelInfo, predictWithModel } from './riskMl.service.js';

/**
 * Builds the features for one student from the existing records, asks the ML
 * model for a prediction, and adds explanations and interventions that come
 * from the student's own data. No figure here is generated or hard-coded.
 */

const FEATURE_LABELS = {
  attendance_pct: 'Attendance',
  previous_cgpa: 'Previous CGPA',
  internal_marks_pct: 'Internal assessment marks',
  assignment_submission_pct: 'Assignment submission',
  subject_avg_pct: 'Subject average',
  lowest_subject_pct: 'Lowest subject score',
  active_backlogs: 'Active backlogs',
  sgpa_trend: 'SGPA trend',
};

const BAND_LABELS = {
  low: 'Low risk',
  medium: 'Medium risk',
  high: 'High risk',
};

const round1 = (value) => Math.round(value * 10) / 10;
const round2 = (value) => Math.round(value * 100) / 100;

const marksPct = (list) => {
  const scored = list.reduce((sum, mark) => sum + mark.score, 0);
  const max = list.reduce((sum, mark) => sum + mark.maxScore, 0);
  return max > 0 ? percentage(scored, max) : null;
};

function formatFeatureValue(key, value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return 'not recorded';
  if (key === 'active_backlogs') return `${value} subject${Number(value) === 1 ? '' : 's'}`;
  if (key === 'previous_cgpa') return Number(value).toFixed(2);
  if (key === 'sgpa_trend') {
    const number = Number(value);
    return `${number > 0 ? '+' : ''}${number.toFixed(2)}`;
  }
  return `${round1(Number(value))}%`;
}

function buildInsights({ summary, prediction, trend }) {
  const insights = [];
  const {
    attendancePct,
    sessions,
    present,
    lowestAttendanceSubject,
    internalMarksPct,
    internal1Pct,
    internal2Pct,
    assessmentCount,
    assignmentSubmissionPct,
    dueAssignments,
    submittedAssignments,
    pendingAssignments,
    overdueAssignments,
    cgpa,
    completedSemesters,
    sgpaTrend,
    latestSgpa,
    previousSgpa,
    activeBacklogs,
    activeBacklogSubjects,
    lowestSubject,
  } = summary;

  // Attendance
  if (attendancePct < ATTENDANCE_THRESHOLD) {
    insights.push(
      `Low attendance is affecting academic performance: ${attendancePct}% (${present} of ${sessions} classes), below the ${ATTENDANCE_THRESHOLD}% requirement.` +
        (lowestAttendanceSubject
          ? ` The lowest is ${lowestAttendanceSubject.code} at ${lowestAttendanceSubject.attendancePct}%.`
          : '')
    );
  } else {
    insights.push(
      `Attendance is ${attendancePct}% (${present} of ${sessions} classes), above the ${ATTENDANCE_THRESHOLD}% requirement.`
    );
  }

  // Monthly attendance direction
  if (trend.direction === 'declining') {
    insights.push(
      `Monthly attendance is declining: recent months average ${trend.recentPct}% against ${trend.earlierPct}% earlier.`
    );
  } else if (trend.direction === 'improving') {
    insights.push(
      `Monthly attendance is improving: recent months average ${trend.recentPct}% against ${trend.earlierPct}% earlier.`
    );
  }

  // Internal assessment trend
  if (internal1Pct !== null && internal2Pct !== null) {
    const change = round1(internal2Pct - internal1Pct);
    if (change <= -5) {
      insights.push(
        `Internal assessment scores are declining: Internal 2 averages ${internal2Pct}% against ${internal1Pct}% in Internal 1.`
      );
    } else if (change >= 5) {
      insights.push(
        `Internal assessment scores improved: Internal 2 averages ${internal2Pct}% against ${internal1Pct}% in Internal 1.`
      );
    } else {
      insights.push(
        `Internal assessment average is steady at ${internalMarksPct}% across ${assessmentCount} assessments.`
      );
    }
  } else if (internalMarksPct !== null) {
    insights.push(
      `Internal assessment average is ${internalMarksPct}% across ${assessmentCount} assessments.`
    );
  }

  // Assignment submission
  if (assignmentSubmissionPct !== null) {
    if (assignmentSubmissionPct < 80 || overdueAssignments > 0) {
      insights.push(
        `Assignment submission consistency needs improvement: ${assignmentSubmissionPct}% of due assignments submitted (${submittedAssignments} of ${dueAssignments}), with ${overdueAssignments} overdue.`
      );
    } else {
      insights.push(
        `Assignment submission is consistent: ${assignmentSubmissionPct}% of due assignments submitted.`
      );
    }
  }
  if (pendingAssignments > overdueAssignments) {
    insights.push(
      `${pendingAssignments} assignment${pendingAssignments === 1 ? ' is' : 's are'} still not submitted, including upcoming work.`
    );
  }

  // Semester performance comparison
  if (sgpaTrend !== null) {
    if (sgpaTrend >= 0.2) {
      insights.push(
        `Performance has improved compared with the previous semester: latest SGPA is ${latestSgpa} against ${previousSgpa}.`
      );
    } else if (sgpaTrend <= -0.2) {
      insights.push(
        `Performance dropped compared with the previous semester: latest SGPA is ${latestSgpa} against ${previousSgpa}.`
      );
    } else {
      insights.push(
        `Semester performance is stable compared with the previous semester: latest SGPA is ${latestSgpa}.`
      );
    }
  } else if (cgpa !== null) {
    insights.push(`Current CGPA is ${cgpa} from ${completedSemesters} completed semester${completedSemesters === 1 ? '' : 's'}.`);
  } else {
    insights.push('No completed semester history is recorded yet, so previous performance is not used.');
  }

  // Backlogs
  if (activeBacklogs > 0) {
    const codes = [...new Set(activeBacklogSubjects.map((item) => item.code))].join(', ');
    insights.push(`There ${activeBacklogs === 1 ? 'is' : 'are'} ${activeBacklogs} active backlog${activeBacklogs === 1 ? '' : 's'}${codes ? ` (${codes})` : ''}.`);
  } else if (completedSemesters > 0) {
    insights.push('No active backlogs are recorded.');
  }

  // Weakest subject
  if (lowestSubject) {
    if (lowestSubject.pct < 50) {
      insights.push(
        `The lowest subject score is ${lowestSubject.code} ${lowestSubject.title} at ${lowestSubject.pct}%.`
      );
    } else {
      insights.push(
        `All recorded subjects are at or above 50%; the lowest is ${lowestSubject.code} at ${lowestSubject.pct}%.`
      );
    }
  }

  // Strongest model factor
  const topFactor = prediction.factors[0];
  if (topFactor) {
    insights.push(
      topFactor.direction === 'increases_risk'
        ? `The model's strongest factor is ${topFactor.label} (${topFactor.displayValue}), which raises the risk score by about ${Math.abs(topFactor.impact)} points.`
        : `The model's strongest protective factor is ${topFactor.label} (${topFactor.displayValue}), which lowers the risk score by about ${Math.abs(topFactor.impact)} points.`
    );
  }

  return insights;
}

function buildInterventions({ summary, band }) {
  const lines = [];
  const {
    attendancePct,
    lowestAttendanceSubject,
    internalMarksPct,
    internal2Pct,
    internal1Pct,
    assignmentSubmissionPct,
    pendingAssignments,
    overdueAssignments,
    lowestSubject,
    activeBacklogs,
    activeBacklogSubjects,
    sgpaTrend,
    weakestSubjects,
  } = summary;

  if (attendancePct < ATTENDANCE_THRESHOLD) {
    lines.push(
      `Attend additional classes to raise attendance above ${ATTENDANCE_THRESHOLD}%.` +
        (lowestAttendanceSubject
          ? ` Start with ${lowestAttendanceSubject.code} ${lowestAttendanceSubject.title} (${lowestAttendanceSubject.attendancePct}%).`
          : '')
    );
  }

  if (pendingAssignments > 0 || (assignmentSubmissionPct !== null && assignmentSubmissionPct < 80)) {
    lines.push(
      pendingAssignments > 0
        ? `Complete ${pendingAssignments} pending assignment${pendingAssignments === 1 ? '' : 's'}${overdueAssignments > 0 ? ` (${overdueAssignments} overdue)` : ''} before the next internal assessment.`
        : 'Submit all upcoming assignments on time to improve submission consistency.'
    );
  }

  const internalDeclining = internal1Pct !== null && internal2Pct !== null && internal2Pct - internal1Pct <= -5;
  if (internalDeclining || (internalMarksPct !== null && internalMarksPct < 50)) {
    lines.push('Revise internal assessment topics and ask the subject faculty for extra practice questions.');
  }

  if (weakestSubjects.length > 0 && (lowestSubject?.pct ?? 100) < 50) {
    const names = weakestSubjects
      .slice(0, 2)
      .map((subject) => `${subject.code} ${subject.title}`)
      .join(', ');
    lines.push(`Meet the subject faculty and improve performance in ${names}.`);
    lines.push(`Participate in remedial classes for ${weakestSubjects[0].code}.`);
  } else if (weakestSubjects.length > 0 && band !== 'low') {
    lines.push(`Meet the subject faculty for ${weakestSubjects[0].code} ${weakestSubjects[0].title} to strengthen the weakest subject.`);
  }

  if (activeBacklogs > 0) {
    const codes = [...new Set(activeBacklogSubjects.map((item) => item.code))].join(', ');
    lines.push(`Plan a clearance schedule for the active backlog${codes ? ` in ${codes}` : ''}.`);
  }

  if (sgpaTrend !== null && sgpaTrend <= -0.2) {
    lines.push('Meet the academic advisor to discuss the drop from the previous semester.');
  }

  if (lines.length === 0) {
    lines.push('No action needed. Keep the current study routine, attendance and assignment work.');
  }

  return lines;
}

export async function buildRiskPrediction(studentId) {
  const student = await Student.findById(studentId)
    .populate('courses', 'code title credits faculty')
    .lean();

  if (!student) return null;

  const courseIds = student.courses.map((course) => course._id);
  const studentObjectId = student._id;

  const [attendanceByCourse, monthlyRows, marks, assignments, submissions, records] =
    await Promise.all([
      Attendance.aggregate([
        { $match: { student: studentObjectId } },
        {
          $group: {
            _id: '$course',
            total: { $sum: 1 },
            present: {
              $sum: { $cond: [{ $in: ['$status', ['present', 'late']] }, 1, 0] },
            },
          },
        },
      ]),
      Attendance.aggregate([
        { $match: { student: studentObjectId } },
        {
          $group: {
            _id: {
              $dateTrunc: { date: '$date', unit: 'month', timezone: 'Asia/Kolkata' },
            },
            total: { $sum: 1 },
            present: {
              $sum: { $cond: [{ $in: ['$status', ['present', 'late']] }, 1, 0] },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Mark.find({ student: studentObjectId }).populate('course', 'code title').sort({ recordedOn: 1 }).lean(),
      Assignment.find({ course: { $in: courseIds } })
        .select('_id course title dueDate')
        .lean(),
      Submission.find({ student: studentObjectId }).select('assignment late').lean(),
      AcademicRecord.find({ student: studentObjectId }).sort({ semester: 1 }).lean(),
    ]);

  /* ---------- Attendance ---------- */
  const sessions = attendanceByCourse.reduce((sum, row) => sum + row.total, 0);
  const present = attendanceByCourse.reduce((sum, row) => sum + row.present, 0);
  const attendancePct = percentage(present, sessions);

  const attendanceCourseMap = new Map(
    attendanceByCourse.map((row) => [
      String(row._id),
      { total: row.total, present: row.present, pct: percentage(row.present, row.total) },
    ])
  );

  const attendanceCourses = student.courses
    .map((course) => {
      const stats = attendanceCourseMap.get(String(course._id));
      if (!stats || stats.total === 0) return null;
      return {
        code: course.code,
        title: course.title,
        attendancePct: stats.pct,
        sessions: stats.total,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.attendancePct - b.attendancePct);

  const lowestAttendanceSubject = attendanceCourses[0] || null;

  const monthly = monthlyRows.map((row) => ({
    week: row._id,
    pct: percentage(row.present, row.total),
    present: row.present,
    total: row.total,
  }));

  let trend = { direction: 'steady', recentPct: null, earlierPct: null };
  if (monthly.length >= 3) {
    const recentRows = monthly.slice(-2);
    const earlierRows = monthly.slice(0, -2);
    const avg = (list) => round1(list.reduce((sum, row) => sum + row.pct, 0) / list.length);
    const recentPct = avg(recentRows);
    const earlierPct = avg(earlierRows);
    trend = {
      direction: recentPct <= earlierPct - 5 ? 'declining' : recentPct >= earlierPct + 5 ? 'improving' : 'steady',
      recentPct,
      earlierPct,
    };
  }

  /* ---------- Assessment marks ---------- */
  const scoredMarks = marks.filter(
    (mark) => Number.isFinite(mark.score) && Number.isFinite(mark.maxScore) && mark.maxScore > 0
  );
  const internals = scoredMarks.filter(
    (mark) => mark.assessment === 'Internal 1' || mark.assessment === 'Internal 2'
  );
  const internalSource = internals.length > 0 ? internals : scoredMarks;
  const internalMarksPct = marksPct(internalSource);
  const internal1Pct = marksPct(scoredMarks.filter((mark) => mark.assessment === 'Internal 1'));
  const internal2Pct = marksPct(scoredMarks.filter((mark) => mark.assessment === 'Internal 2'));

  // Subject-wise totals from the mark register.
  const subjectMap = new Map();
  scoredMarks.forEach((mark) => {
    const key = String(mark.course?._id || mark.course);
    const entry = subjectMap.get(key) || {
      code: mark.course?.code || 'Subject',
      title: mark.course?.title || '',
      score: 0,
      maxScore: 0,
      assessments: 0,
    };
    entry.score += mark.score;
    entry.maxScore += mark.maxScore;
    entry.assessments += 1;
    subjectMap.set(key, entry);
  });

  const subjectPerformance = [...subjectMap.values()]
    .map((entry) => ({
      code: entry.code,
      title: entry.title,
      pct: percentage(entry.score, entry.maxScore),
      assessments: entry.assessments,
    }))
    .sort((a, b) => a.pct - b.pct);

  const subjectAvgPct =
    subjectPerformance.length > 0
      ? round1(
          subjectPerformance.reduce((sum, subject) => sum + subject.pct, 0) /
            subjectPerformance.length
        )
      : null;
  const lowestSubject = subjectPerformance[0] || null;
  const lowestSubjectPct = lowestSubject ? lowestSubject.pct : null;
  const weakestSubjects = subjectPerformance.slice(0, 3);

  /* ---------- Assignments ---------- */
  const assignmentIds = new Set(assignments.map((item) => String(item._id)));
  const submittedIds = new Set(
    submissions
      .filter((row) => assignmentIds.has(String(row.assignment)))
      .map((row) => String(row.assignment))
  );

  const now = Date.now();
  const dueAssignments = assignments.filter(
    (item) => new Date(item.dueDate).getTime() <= now
  );
  const submittedDue = dueAssignments.filter((item) => submittedIds.has(String(item._id)));
  const assignmentSubmissionPct =
    dueAssignments.length > 0 ? percentage(submittedDue.length, dueAssignments.length) : null;

  const pendingList = assignments.filter((item) => !submittedIds.has(String(item._id)));
  const overdueList = pendingList.filter(
    (item) => new Date(item.dueDate).getTime() <= now
  );

  /* ---------- Academic history ---------- */
  const completedRecords = records.filter(
    (record) =>
      record.status !== 'in progress' &&
      record.subjects.some(
        (subject) => subject.status !== 'in progress' && Number.isFinite(subject.gradePoints)
      )
  );

  const performanceTrend = completedRecords
    .map((record) => ({
      semester: record.semester,
      label: `Sem ${record.semester}`,
      sgpa: sgpaOf(record.subjects),
      credits: record.subjects
        .filter((subject) => subject.status === 'pass')
        .reduce((sum, subject) => sum + subject.credits, 0),
      current: false,
    }))
    .filter((row) => row.sgpa !== null);

  const gradedSubjects = completedRecords.flatMap((record) =>
    record.subjects.filter(
      (subject) => subject.status !== 'in progress' && Number.isFinite(subject.gradePoints)
    )
  );
  const gradedCredits = gradedSubjects.reduce((sum, subject) => sum + subject.credits, 0);
  const gradedPoints = gradedSubjects.reduce(
    (sum, subject) => sum + subject.gradePoints * subject.credits,
    0
  );
  const cgpa = gradedCredits > 0 ? round2(gradedPoints / gradedCredits) : null;

  const activeBacklogSubjects = [];
  completedRecords.forEach((record) => {
    record.subjects.forEach((subject) => {
      const failed = subject.status === 'fail';
      const openBacklog = subject.wasBacklog && !subject.cleared;
      if (failed || openBacklog) {
        activeBacklogSubjects.push({
          code: subject.code,
          title: subject.title,
          semester: record.semester,
        });
      }
    });
  });
  const activeBacklogs = activeBacklogSubjects.length;

  const sgpaTrend =
    performanceTrend.length >= 2
      ? round2(
          performanceTrend[performanceTrend.length - 1].sgpa -
            performanceTrend[performanceTrend.length - 2].sgpa
        )
      : null;
  const latestSgpa =
    performanceTrend.length >= 1 ? performanceTrend[performanceTrend.length - 1].sgpa : null;
  const previousSgpa =
    performanceTrend.length >= 2 ? performanceTrend[performanceTrend.length - 2].sgpa : null;

  const summary = {
    attendancePct,
    sessions,
    present,
    attendanceThreshold: ATTENDANCE_THRESHOLD,
    lowestAttendanceSubject,
    cgpa,
    completedSemesters: completedRecords.length,
    internalMarksPct,
    internal1Pct,
    internal2Pct,
    assessmentCount: internalSource.length,
    assignmentSubmissionPct,
    dueAssignments: dueAssignments.length,
    submittedAssignments: submittedDue.length,
    pendingAssignments: pendingList.length,
    overdueAssignments: overdueList.length,
    subjectAvgPct,
    lowestSubject,
    weakestSubjects,
    activeBacklogs,
    activeBacklogSubjects,
    sgpaTrend,
    latestSgpa,
    previousSgpa,
  };

  /* ---------- Data availability ---------- */
  const missing = [];
  if (sessions === 0) missing.push('attendance records');
  if (scoredMarks.length === 0) missing.push('assessment marks');

  if (missing.length > 0) {
    return {
      available: false,
      reason: `The prediction is unavailable because this student has no ${missing.join(' or ')} yet.`,
      missing,
      student: {
        id: student._id,
        name: student.name,
        rollNumber: student.rollNumber,
        semester: student.semester,
        section: student.section,
      },
      summary: {
        attendancePct,
        sessions,
        present,
        cgpa,
        internalMarksPct,
        assignmentSubmissionPct,
        activeBacklogs,
      },
      charts: {
        performanceTrend,
        attendanceTrend: monthly,
        subjectPerformance: subjectPerformance.map(({ code, title, pct }) => ({
          code,
          title,
          pct,
        })),
      },
    };
  }

  /* ---------- Model call ---------- */
  const features = {
    attendance_pct: attendancePct,
    previous_cgpa: cgpa,
    internal_marks_pct: internalMarksPct,
    assignment_submission_pct: assignmentSubmissionPct,
    subject_avg_pct: subjectAvgPct,
    lowest_subject_pct: lowestSubjectPct,
    active_backlogs: activeBacklogs,
    sgpa_trend: sgpaTrend,
  };

  const { prediction, model } = await predictWithModel(features);
  const info = modelInfo();

  const factors = prediction.factors.map((factor) => ({
    key: factor.feature,
    label: FEATURE_LABELS[factor.feature] || factor.feature,
    value: factor.value,
    displayValue: formatFeatureValue(factor.feature, factor.value),
    impact: factor.impact,
    direction: factor.direction,
  }));

  const imputed = (prediction.imputed_features || []).map((key) => ({
    key,
    label: FEATURE_LABELS[key] || key,
  }));

  const predictionBlock = {
    band: prediction.band,
    label: BAND_LABELS[prediction.band] || prediction.band,
    confidence: prediction.confidence,
    probabilities: prediction.probabilities,
    riskScore: prediction.risk_score,
    factors,
    imputed,
    model: {
      name: model || info?.name || 'unknown',
      trainedAt: info?.trainedAt || null,
      trainedOnSample: Boolean(info?.trainedOnSample),
      note: info?.note || '',
      evaluation: info?.evaluation || null,
    },
  };

  return {
    available: true,
    student: {
      id: student._id,
      name: student.name,
      rollNumber: student.rollNumber,
      semester: student.semester,
      section: student.section,
    },
    prediction: predictionBlock,
    summary,
    charts: {
      performanceTrend,
      attendanceTrend: monthly,
      subjectPerformance: subjectPerformance.map(({ code, title, pct }) => ({
        code,
        title,
        pct,
      })),
      riskFactors: factors,
    },
    insights: buildInsights({ summary, prediction: predictionBlock, trend }),
    interventions: buildInterventions({ summary, band: prediction.band }),
  };
}
