import mongoose from 'mongoose';
import Attendance from '../models/Attendance.js';
import Course from '../models/Course.js';
import Student from '../models/Student.js';
import { ACADEMIC_TIMEZONE, percentage, ATTENDANCE_THRESHOLD } from '../utils/academic.js';

const startOfDay = (value) => {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
};

const isDate = (value) => !Number.isNaN(new Date(value).getTime());

/** Courses with their attendance figure and most recent session date. */
export async function courseAttendance(req, res) {
  const [courses, stats] = await Promise.all([
    Course.find().sort({ code: 1 }).lean(),
    Attendance.aggregate([
      {
        $group: {
          _id: '$course',
          total: { $sum: 1 },
          present: { $sum: { $cond: [{ $in: ['$status', ['present', 'late']] }, 1, 0] } },
          lastDate: { $max: '$date' },
          sessions: {
            $addToSet: {
              $dateTrunc: { date: '$date', unit: 'day', timezone: ACADEMIC_TIMEZONE },
            },
          },
        },
      },
    ]),
  ]);

  const map = new Map(stats.map((row) => [String(row._id), row]));

  res.json({
    success: true,
    data: courses.map((course) => {
      const row = map.get(String(course._id)) || {
        total: 0,
        present: 0,
        lastDate: null,
        sessions: [],
      };
      return {
        id: course._id,
        code: course.code,
        title: course.title,
        faculty: course.faculty,
        attendancePct: percentage(row.present, row.total),
        records: row.total,
        sessions: row.sessions.length,
        lastDate: row.lastDate,
      };
    }),
  });
}

/**
 * The class register for one course and one day.
 * When no date is given, the most recent session is used.
 */
export async function getRoster(req, res) {
  const { course, date } = req.query;

  // With no course selected, open the first course in the catalogue.
  let courseId = course;

  if (!mongoose.isValidObjectId(courseId)) {
    const first = await Course.findOne().sort({ code: 1 }).select('_id').lean();

    if (!first) {
      return res.status(404).json({ success: false, message: 'No courses are available' });
    }

    courseId = first._id;
  }

  let sessionDate;

  if (date && isDate(date)) {
    sessionDate = startOfDay(date);
  } else {
    const latest = await Attendance.findOne({ course: courseId })
      .sort({ date: -1 })
      .select('date')
      .lean();
    sessionDate = latest ? startOfDay(latest.date) : startOfDay(new Date());
  }

  const courseDoc = await Course.findById(courseId).lean();

  if (!courseDoc) {
    return res.status(404).json({ success: false, message: 'Course not found' });
  }

  const [students, records] = await Promise.all([
    Student.find({ courses: courseId, status: { $ne: 'graduated' } })
      .sort({ rollNumber: 1 })
      .select('name rollNumber section')
      .lean(),
    Attendance.find({ course: courseId, date: sessionDate }).lean(),
  ]);

  const statusMap = new Map(records.map((row) => [String(row.student), row.status]));

  const rows = students.map((student) => ({
    id: student._id,
    name: student.name,
    rollNumber: student.rollNumber,
    section: student.section,
    status: statusMap.get(String(student._id)) || null,
  }));

  const present = rows.filter((row) => row.status === 'present').length;
  const late = rows.filter((row) => row.status === 'late').length;
  const absent = rows.filter((row) => row.status === 'absent').length;

  res.json({
    success: true,
    data: {
      course: {
        id: courseDoc._id,
        code: courseDoc.code,
        title: courseDoc.title,
        faculty: courseDoc.faculty,
      },
      date: sessionDate,
      rows,
      summary: {
        total: rows.length,
        present,
        late,
        absent,
        unmarked: rows.length - present - late - absent,
        pct: percentage(present + late, rows.length),
      },
    },
  });
}

/** Mark or correct one attendance record for a student. */
export async function markAttendance(req, res) {
  const { studentId, courseId, date, status } = req.body || {};

  if (!mongoose.isValidObjectId(studentId) || !mongoose.isValidObjectId(courseId)) {
    return res.status(400).json({ success: false, message: 'Student and course are required' });
  }

  if (!['present', 'late', 'absent'].includes(status)) {
    return res.status(400).json({ success: false, message: 'Unknown attendance status' });
  }

  if (!date || !isDate(date)) {
    return res.status(400).json({ success: false, message: 'A valid date is required' });
  }

  const record = await Attendance.findOneAndUpdate(
    { student: studentId, course: courseId, date: startOfDay(date) },
    { student: studentId, course: courseId, date: startOfDay(date), status },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).lean();

  res.json({ success: true, data: record });
}

/**
 * How many classes must be attended in a row to reach the target?
 * attended + x >= target * (total + x), solved for x.
 * For 75%: x = 3 * total - 4 * attended.
 */
export function classesNeeded(total, attended, target = ATTENDANCE_THRESHOLD) {
  const needed = Math.ceil((target * total - 100 * attended) / (100 - target));
  return Math.max(0, needed);
}

/** Classes that can still be missed and stay at the target. */
export function classesCanMiss(total, attended, target = ATTENDANCE_THRESHOLD) {
  return Math.max(0, Math.floor((100 * attended) / target - total));
}

/**
 * GET /api/attendance/shortage?studentId=&course=&target=
 * Admin or faculty may ask for any student; a student only for themselves.
 */
export async function shortageCalculator(req, res) {
  const { studentId, course, target = ATTENDANCE_THRESHOLD } = req.query;

  if (!mongoose.isValidObjectId(studentId)) {
    return res.status(400).json({ success: false, message: 'A valid student id is required' });
  }

  if (req.user.role === 'student' && String(req.user.student?._id) !== String(studentId)) {
    return res.status(403).json({ success: false, message: 'You can only view your own attendance' });
  }

  if (
    req.user.role === 'faculty' &&
    mongoose.isValidObjectId(course) &&
    !(req.facultyCourseIds || []).some((id) => String(id) === String(course))
  ) {
    return res.status(403).json({ success: false, message: 'This is not your course' });
  }

  const targetNumber = Math.min(95, Math.max(50, Number(target) || ATTENDANCE_THRESHOLD));
  const match = { student: new mongoose.Types.ObjectId(String(studentId)) };
  if (mongoose.isValidObjectId(course)) {
    match.course = new mongoose.Types.ObjectId(String(course));
  }

  const [rows, courses] = await Promise.all([
    Attendance.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$course',
          total: { $sum: 1 },
          present: { $sum: { $cond: [{ $in: ['$status', ['present', 'late']] }, 1, 0] } },
        },
      },
    ]),
    Course.find({ _id: { $in: (await Attendance.distinct('course', match)).map(String) } })
      .select('code title')
      .lean(),
  ]);

  const courseMap = new Map(courses.map((item) => [String(item._id), item]));

  const perCourse = rows.map((row) => {
    const pct = percentage(row.present, row.total);
    return {
      id: row._id,
      code: courseMap.get(String(row._id))?.code || '—',
      title: courseMap.get(String(row._id))?.title || '',
      total: row.total,
      attended: row.present,
      pct,
      needed: classesNeeded(row.total, row.present, targetNumber),
      canMiss: classesCanMiss(row.total, row.present, targetNumber),
    };
  });

  const total = rows.reduce((sum, row) => sum + row.total, 0);
  const attended = rows.reduce((sum, row) => sum + row.present, 0);

  res.json({
    success: true,
    data: {
      target: targetNumber,
      overall: {
        total,
        attended,
        pct: percentage(attended, total),
        needed: classesNeeded(total, attended, targetNumber),
        canMiss: classesCanMiss(total, attended, targetNumber),
      },
      courses: perCourse.sort((a, b) => a.pct - b.pct),
    },
  });
}

/**
 * GET /api/attendance/monthly?studentId=&course=
 * Attendance per month, for the monthly report and the history chart.
 */
export async function monthlyAttendance(req, res) {
  let { studentId, course } = req.query;

  if (req.user.role === 'student') {
    studentId = req.user.student?._id;
  }

  if (!mongoose.isValidObjectId(studentId)) {
    return res.status(400).json({ success: false, message: 'A valid student id is required' });
  }

  const match = { student: new mongoose.Types.ObjectId(String(studentId)) };
  if (mongoose.isValidObjectId(course)) {
    match.course = new mongoose.Types.ObjectId(String(course));
  }

  const rows = await Attendance.aggregate([
    { $match: match },
    {
      $group: {
        _id: { $dateTrunc: { date: '$date', unit: 'month', timezone: ACADEMIC_TIMEZONE } },
        total: { $sum: 1 },
        present: { $sum: { $cond: [{ $in: ['$status', ['present', 'late']] }, 1, 0] } },
        absent: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
        late: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  res.json({
    success: true,
    data: rows.map((row) => ({
      month: row._id,
      total: row.total,
      present: row.present,
      absent: row.absent,
      late: row.late,
      pct: percentage(row.present, row.total),
    })),
  });
}
