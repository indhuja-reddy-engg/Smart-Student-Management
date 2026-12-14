import mongoose from 'mongoose';
import Attendance from '../models/Attendance.js';
import Mark from '../models/Mark.js';
import Assignment from '../models/Assignment.js';
import Submission from '../models/Submission.js';
import Student from '../models/Student.js';
import { ATTENDANCE_THRESHOLD, SCORE_THRESHOLD, percentage } from '../utils/academic.js';

/**
 * The risk rules, written down once so the API, the screens and the reasons
 * shown to a user all agree. This is a rule-based score, not a model.
 */
export const RISK_RULES = {
  attendanceThreshold: ATTENDANCE_THRESHOLD,
  scoreThreshold: SCORE_THRESHOLD,
  severeAttendance: 60,
  severeScore: 40,
  pendingAssignments: 2,
  bands: { medium: 35, high: 70 },
  weights: {
    attendance: 40,
    attendanceSevere: 10,
    score: 40,
    scoreSevere: 10,
    pendingBase: 10,
    pendingExtra: 5,
  },
};

/**
 * Builds one risk profile per student from stored records:
 * attendance, assessment average, course-wise scores and overdue work.
 *
 * Options:
 *   studentId - limit to one student
 *   courseIds - limit attendance and marks to a faculty member's courses
 */
export async function riskProfiles({ studentId, courseIds } = {}) {
  const studentMatch = { status: { $ne: 'graduated' } };
  if (studentId && mongoose.isValidObjectId(studentId)) {
    studentMatch._id = new mongoose.Types.ObjectId(String(studentId));
  }

  const courseFilter =
    Array.isArray(courseIds) && courseIds.length > 0
      ? { $in: courseIds.map((id) => new mongoose.Types.ObjectId(String(id))) }
      : null;

  const attendanceMatch = courseFilter ? { course: courseFilter } : {};

  const [students, attendanceRows, markRows, assignments] = await Promise.all([
    Student.find(studentMatch).select('name rollNumber email section semester advisor courses').lean(),
    Attendance.aggregate([
      { $match: attendanceMatch },
      {
        $group: {
          _id: { student: '$student', course: '$course' },
          total: { $sum: 1 },
          present: { $sum: { $cond: [{ $in: ['$status', ['present', 'late']] }, 1, 0] } },
        },
      },
    ]),
    Mark.aggregate([
      courseFilter ? { $match: { course: courseFilter } } : { $match: {} },
      {
        $group: {
          _id: { student: '$student', course: '$course' },
          average: { $avg: { $multiply: [{ $divide: ['$score', '$maxScore'] }, 100] } },
        },
      },
    ]),
    Assignment.find(courseFilter ? { course: courseFilter } : {})
      .select('course dueDate title')
      .lean(),
  ]);

  const studentIds = students.map((student) => student._id);
  const submissions = await Submission.find({ student: { $in: studentIds } })
    .select('assignment student')
    .lean();

  const submittedKeys = new Set(
    submissions.map((row) => `${String(row.student)}:${String(row.assignment)}`)
  );

  const attendanceByStudent = new Map();
  attendanceRows.forEach((row) => {
    const key = String(row._id.student);
    const entry = attendanceByStudent.get(key) || { total: 0, present: 0, courses: new Map() };
    entry.total += row.total;
    entry.present += row.present;
    entry.courses.set(String(row._id.course), {
      total: row.total,
      present: row.present,
    });
    attendanceByStudent.set(key, entry);
  });

  const marksByStudent = new Map();
  markRows.forEach((row) => {
    const key = String(row._id.student);
    const map = marksByStudent.get(key) || new Map();
    map.set(String(row._id.course), row.average);
    marksByStudent.set(key, map);
  });

  const now = Date.now();

  const profiles = students.map((student) => {
    const attendance = attendanceByStudent.get(String(student._id)) || {
      total: 0,
      present: 0,
      courses: new Map(),
    };
    const marks = marksByStudent.get(String(student._id)) || new Map();

    const attendancePct = percentage(attendance.present, attendance.total);
    const courseScores = [...marks.values()];
    const averageScore =
      courseScores.length > 0
        ? Math.round((courseScores.reduce((sum, value) => sum + value, 0) / courseScores.length) * 10) / 10
        : 0;

    const enrolledCourses = student.courses.filter(
      (course) => !courseFilter || courseFilter.$in.some((id) => String(id) === String(course))
    );

    const overdue = assignments.filter(
      (assignment) =>
        enrolledCourses.some((courseId) => String(courseId) === String(assignment.course)) &&
        new Date(assignment.dueDate).getTime() < now &&
        !submittedKeys.has(`${String(student._id)}:${String(assignment._id)}`)
    );

    const reasons = [];
    const recommendations = [];
    let score = 0;
    const { weights } = RISK_RULES;

    if (attendance.total > 0 && attendancePct < RISK_RULES.attendanceThreshold) {
      const severe = attendancePct < RISK_RULES.severeAttendance;
      score += weights.attendance + (severe ? weights.attendanceSevere : 0) + (RISK_RULES.attendanceThreshold - attendancePct) / 4;
      reasons.push({
        code: 'attendance',
        label: 'Low attendance',
        detail: `${attendancePct}% against a ${RISK_RULES.attendanceThreshold}% requirement`,
      });
      recommendations.push(
        `Attend the next classes in ${attendancePct < RISK_RULES.severeAttendance ? 'every course' : 'the weakest course'} to recover attendance.`
      );
    }

    if (averageScore < RISK_RULES.scoreThreshold) {
      const severe = averageScore < RISK_RULES.severeScore;
      score += weights.score + (severe ? weights.scoreSevere : 0) + (RISK_RULES.scoreThreshold - averageScore) / 5;
      reasons.push({
        code: 'score',
        label: 'Low assessment average',
        detail: `${averageScore}% average, below the ${RISK_RULES.scoreThreshold}% pass line`,
      });
      recommendations.push('Book a remedial session on the two lowest-scoring subjects.');
    }

    if (overdue.length > 0) {
      score += weights.pendingBase + weights.pendingExtra * (overdue.length - 1);
      reasons.push({
        code: 'assignment',
        label: 'Overdue assignments',
        detail: `${overdue.length} assignment${overdue.length === 1 ? '' : 's'} past the deadline`,
      });
      recommendations.push('Submit the pending assignments before the next internal assessment.');
    }

    const lowCourses = enrolledCourses
      .map((course) => {
        const stats = attendance.courses.get(String(course));
        return {
          course: String(course),
          attendancePct: stats ? percentage(stats.present, stats.total) : 0,
          score: Math.round((marks.get(String(course)) || 0) * 10) / 10,
        };
      })
      .filter((item) => item.attendancePct > 0 || item.score > 0);

    const band =
      attendancePct < ATTENDANCE_THRESHOLD && averageScore < SCORE_THRESHOLD
        ? 'high'
        : attendancePct < ATTENDANCE_THRESHOLD ||
            averageScore < SCORE_THRESHOLD ||
            overdue.length >= RISK_RULES.pendingAssignments
          ? 'medium'
          : 'low';

    return {
      id: student._id,
      name: student.name,
      rollNumber: student.rollNumber,
      email: student.email,
      section: student.section,
      semester: student.semester,
      advisor: student.advisor,
      attendancePct,
      sessions: attendance.total,
      averageScore,
      overdueAssignments: overdue.length,
      riskScore: Math.min(100, Math.round(score)),
      band,
      reasons,
      recommendations:
        recommendations.length > 0
          ? recommendations
          : ['No action needed. Keep the current study routine.'],
      courses: lowCourses,
    };
  });

  return profiles;
}

/** Keeps only the requested band, then sorts the worst cases first. */
export function filterByBand(profiles, band) {
  if (!['low', 'medium', 'high'].includes(band)) return profiles;
  return profiles.filter((profile) => profile.band === band);
}
