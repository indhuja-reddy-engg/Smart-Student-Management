import Course from '../models/Course.js';
import Student from '../models/Student.js';
import Attendance from '../models/Attendance.js';
import Mark from '../models/Mark.js';
import { riskProfiles } from '../services/risk.service.js';
import { percentage, ATTENDANCE_THRESHOLD } from '../utils/academic.js';

/** CSV helpers: quote a value and build a file. */
const cell = (value) => {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const toCsv = (headers, rows) =>
  [headers, ...rows].map((row) => row.map(cell).join(',')).join('\r\n');

function sendCsv(res, filename, csv) {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(`\uFEFF${csv}`);
}

/**
 * Attendance report: one row per student per course.
 * A faculty member sees only their own courses.
 */
async function attendanceReport(req) {
  const filter = req.user.role === 'faculty' ? { _id: { $in: req.facultyCourseIds || [] } } : {};
  const [courses, students, attendance] = await Promise.all([
    Course.find(filter).sort({ code: 1 }).lean(),
    Student.find({ status: { $ne: 'graduated' } }).select('name rollNumber section courses').lean(),
    Attendance.aggregate([
      {
        $group: {
          _id: { student: '$student', course: '$course' },
          total: { $sum: 1 },
          present: { $sum: { $cond: [{ $in: ['$status', ['present', 'late']] }, 1, 0] } },
        },
      },
    ]),
  ]);

  const courseMap = new Map(courses.map((course) => [String(course._id), course]));
  const statMap = new Map(
    attendance.map((row) => [`${String(row._id.student)}:${String(row._id.course)}`, row])
  );

  const rows = [];
  students.forEach((student) => {
    student.courses.forEach((courseId) => {
      const course = courseMap.get(String(courseId));
      if (!course) return;
      const stat = statMap.get(`${String(student._id)}:${String(courseId)}`) || {
        total: 0,
        present: 0,
      };
      const pct = percentage(stat.present, stat.total);
      rows.push([
        student.rollNumber,
        student.name,
        student.section,
        course.code,
        course.title,
        stat.total,
        stat.present,
        stat.total - stat.present,
        pct,
        pct < ATTENDANCE_THRESHOLD ? 'Shortage' : 'OK',
      ]);
    });
  });

  return toCsv(
    ['Roll number', 'Student', 'Section', 'Course code', 'Course', 'Classes', 'Attended', 'Missed', 'Attendance %', 'Status'],
    rows
  );
}

/** One row per student: overall attendance, score and risk band. */
async function performanceReport(req) {
  const courseIds = req.user.role === 'faculty' ? req.facultyCourseIds : [];
  const profiles = await riskProfiles({ courseIds });

  return toCsv(
    ['Roll number', 'Student', 'Section', 'Attendance %', 'Average score %', 'Risk band', 'Risk score', 'Reasons'],
    profiles.map((profile) => [
      profile.rollNumber,
      profile.name,
      profile.section,
      profile.attendancePct,
      profile.averageScore,
      profile.band,
      profile.riskScore,
      profile.reasons.map((reason) => `${reason.label}: ${reason.detail}`).join('; '),
    ])
  );
}

/** Course-level totals. */
async function courseReport() {
  const [courses, attendance, marks, enrolment] = await Promise.all([
    Course.find().sort({ code: 1 }).lean(),
    Attendance.aggregate([
      {
        $group: {
          _id: '$course',
          total: { $sum: 1 },
          present: { $sum: { $cond: [{ $in: ['$status', ['present', 'late']] }, 1, 0] } },
        },
      },
    ]),
    Mark.aggregate([
      {
        $group: {
          _id: '$course',
          average: { $avg: { $multiply: [{ $divide: ['$score', '$maxScore'] }, 100] } },
        },
      },
    ]),
    Student.aggregate([{ $unwind: '$courses' }, { $group: { _id: '$courses', students: { $sum: 1 } } }]),
  ]);

  const attMap = new Map(attendance.map((row) => [String(row._id), row]));
  const markMap = new Map(marks.map((row) => [String(row._id), row.average]));
  const enrolMap = new Map(enrolment.map((row) => [String(row._id), row.students]));

  return toCsv(
    ['Code', 'Course', 'Faculty', 'Semester', 'Credits', 'Students', 'Classes', 'Attendance %', 'Average score %'],
    courses.map((course) => {
      const att = attMap.get(String(course._id)) || { total: 0, present: 0 };
      return [
        course.code,
        course.title,
        course.faculty,
        course.semester,
        course.credits,
        enrolMap.get(String(course._id)) || 0,
        att.total,
        percentage(att.present, att.total),
        Math.round((markMap.get(String(course._id)) || 0) * 10) / 10,
      ];
    })
  );
}

const reports = {
  attendance: { file: 'attendance-report.csv', build: attendanceReport },
  performance: { file: 'performance-report.csv', build: performanceReport },
  risk: { file: 'risk-report.csv', build: performanceReport },
  courses: { file: 'course-performance.csv', build: courseReport },
};

/** GET /api/reports/:type.csv */
export async function downloadReport(req, res) {
  const key = String(req.params.type || '').replace(/\.csv$/, '');
  const report = reports[key];

  if (!report) {
    return res.status(404).json({ success: false, message: 'Unknown report' });
  }

  // The course report covers the whole catalogue, so it stays with admin.
  if (key === 'courses' && req.user.role !== 'admin') {
    return res
      .status(403)
      .json({ success: false, message: 'Only administrators can export the course report' });
  }

  const csv = await report.build(req);
  sendCsv(res, report.file, csv);
}
