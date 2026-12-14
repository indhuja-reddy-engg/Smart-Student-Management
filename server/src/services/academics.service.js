import Attendance from '../models/Attendance.js';
import Mark from '../models/Mark.js';
import { percentage, riskLevel } from '../utils/academic.js';

/**
 * One aggregation for the numbers every screen asks for:
 * attendance % and average score per student, plus the risk level that
 * follows from them. Returns a Map keyed by student id.
 */
export async function studentSignals() {
  const [attendance, marks] = await Promise.all([
    Attendance.aggregate([
      {
        $group: {
          _id: '$student',
          total: { $sum: 1 },
          present: {
            $sum: { $cond: [{ $in: ['$status', ['present', 'late']] }, 1, 0] },
          },
        },
      },
    ]),
    Mark.aggregate([
      {
        $group: {
          _id: '$student',
          average: {
            $avg: {
              $multiply: [{ $divide: ['$score', '$maxScore'] }, 100],
            },
          },
          assessments: { $sum: 1 },
        },
      },
    ]),
  ]);

  const signals = new Map();

  attendance.forEach((row) => {
    signals.set(String(row._id), {
      sessions: row.total,
      present: row.present,
      average: 0,
      assessments: 0,
    });
  });

  marks.forEach((row) => {
    const entry = signals.get(String(row._id)) || {
      sessions: 0,
      present: 0,
      average: 0,
      assessments: 0,
    };
    entry.average = row.average;
    entry.assessments = row.assessments;
    signals.set(String(row._id), entry);
  });

  const result = new Map();

  signals.forEach((entry, id) => {
    const attendancePct = percentage(entry.present, entry.sessions);
    const averageScore = Math.round((entry.average || 0) * 10) / 10;
    result.set(id, {
      attendancePct,
      averageScore,
      sessions: entry.sessions,
      assessments: entry.assessments,
      risk: riskLevel(attendancePct, averageScore),
    });
  });

  return result;
}

/** Attendance condition used inside aggregations. */
export const attendedCondition = {
  $in: ['$status', ['present', 'late']],
};
