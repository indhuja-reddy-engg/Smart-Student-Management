import Activity from '../models/Activity.js';
import AcademicEvent from '../models/AcademicEvent.js';
import Attendance from '../models/Attendance.js';
import Student from '../models/Student.js';
import Faculty from '../models/Faculty.js';
import Course from '../models/Course.js';
import Assignment from '../models/Assignment.js';
import Submission from '../models/Submission.js';
import { studentSignals, attendedCondition } from '../services/academics.service.js';
import { ACADEMIC_TIMEZONE, average, scoreBands } from '../utils/academic.js';

const DAY = 24 * 60 * 60 * 1000;

/**
 * Everything the dashboard shows, computed from stored records only.
 * No numbers are written in the client.
 */
export async function getDashboard(req, res) {
  const now = new Date();
  const since = new Date(now.getTime() - 8 * 7 * DAY);

  const [totalStudents, totalFaculty, totalCourses, assignmentCounts, pendingSubmissions, signals, trendRows, latestRows, events, activity] =
    await Promise.all([
      Student.countDocuments({ status: { $ne: 'graduated' } }),
      Faculty.countDocuments({ status: 'active' }),
      Course.countDocuments(),
      Assignment.countDocuments(),
      Submission.countDocuments({ status: 'submitted' }),
      studentSignals(),
      Attendance.aggregate([
        { $match: { date: { $gte: since } } },
        {
          $group: {
                          _id: {
                $dateTrunc: {
                  date: '$date',
                  unit: 'week',
                  startOfWeek: 'monday',
                  timezone: ACADEMIC_TIMEZONE,
                },
              },
            total: { $sum: 1 },
            present: { $sum: { $cond: [attendedCondition, 1, 0] } },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Attendance.aggregate([
        {
          $group: {
            _id: { $dateTrunc: { date: '$date', unit: 'day', timezone: ACADEMIC_TIMEZONE } },
            total: { $sum: 1 },
            present: { $sum: { $cond: [attendedCondition, 1, 0] } },
          },
        },
        { $sort: { _id: -1 } },
        { $limit: 2 },
      ]),
      AcademicEvent.find({ date: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) } })
        .sort({ date: 1 })
        .limit(6)
        .populate('course', 'code title')
        .lean(),
      Activity.find().sort({ createdAt: -1 }).limit(6).lean(),
    ]);

  const values = [...signals.values()];

  const overallAttendance =
    values.length > 0
      ? Math.round(
          (values.reduce((sum, item) => sum + item.attendancePct, 0) / values.length) * 10
        ) / 10
      : 0;

  const averageScore = average(values.map((item) => item.averageScore));
  const critical = values.filter((item) => item.risk === 'critical').length;
  const atRisk = values.filter((item) => item.risk !== 'healthy').length;

  const attendanceTrend = trendRows.map((row) => ({
    week: row._id,
    total: row.total,
    present: row.present,
    pct: row.total ? Math.round((row.present / row.total) * 1000) / 10 : 0,
  }));

  const latest = latestRows[0];
  const previous = latestRows[1];
  const latestSession = latest
    ? {
        date: latest._id,
        pct: latest.total ? Math.round((latest.present / latest.total) * 1000) / 10 : 0,
        present: latest.present,
        total: latest.total,
        change: previous
          ? Math.round(
              (latest.present / latest.total - previous.present / previous.total) * 1000
            ) / 10
          : 0,
      }
    : null;

  const riskIds = [...signals.entries()]
    .filter(([, value]) => value.risk !== 'healthy')
    .sort((a, b) => a[1].attendancePct - b[1].attendancePct)
    .slice(0, 5)
    .map(([id]) => id);

  const riskStudents = await Student.find({ _id: { $in: riskIds } })
    .select('name rollNumber section')
    .lean();

  const riskList = riskStudents
    .map((student) => ({
      id: student._id,
      name: student.name,
      rollNumber: student.rollNumber,
      section: student.section,
      ...signals.get(String(student._id)),
    }))
    .sort((a, b) => a.attendancePct - b.attendancePct);

  const performanceBands = scoreBands.map((band) => ({
    label: band.label,
    count: values.filter(
      (item) => item.averageScore >= band.min && item.averageScore < band.max
    ).length,
  }));

  res.json({
    success: true,
    data: {
      totals: {
        students: totalStudents,
        faculty: totalFaculty,
        courses: totalCourses,
        atRisk,
        critical,
        healthy: values.length - atRisk,
        assignments: assignmentCounts,
        pendingSubmissions,
      },
      overallAttendance,
      averageScore,
      latestSession,
      attendanceTrend,
      performanceBands,
      riskStudents: riskList,
      upcomingEvents: events,
      recentActivity: activity,
    },
  });
}
