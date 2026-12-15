import mongoose from 'mongoose';
import Student from '../models/Student.js';
import Timetable from '../models/Timetable.js';
import Attendance from '../models/Attendance.js';
import { ATTENDANCE_THRESHOLD, currentAcademicYear, percentage } from '../utils/academic.js';

const DAY_LABELS = {
  1: 'Monday',
  2: 'Tuesday',
  3: 'Wednesday',
  4: 'Thursday',
  5: 'Friday',
  6: 'Saturday',
};

/**
 * GET /api/me/timetable
 * The published timetable for the signed-in student only.
 * The department, semester, section and academic year come from the student
 * record behind the token. The request takes no id, so a student cannot ask
 * for another section by changing a URL.
 */
export async function myTimetable(req, res) {
  const studentId = req.user.student?._id;

  if (!studentId) {
    return res
      .status(403)
      .json({ success: false, message: 'This account is not linked to a student record' });
  }

  const student = await Student.findById(studentId)
    .select('department semester section academicYear')
    .lean();

  if (!student) {
    return res.status(404).json({ success: false, message: 'Student record not found' });
  }

  const academicYear = student.academicYear || currentAcademicYear();

  const timetable = await Timetable.findOne({
    department: student.department,
    semester: student.semester,
    section: String(student.section || '').toUpperCase(),
    academicYear,
    status: 'published',
  })
    .populate('slots.course', 'code title credits')
    .lean();

  const meta = {
    academicYear,
    semester: student.semester,
    department: student.department,
    section: student.section,
    publishedAt: timetable?.publishedAt || null,
    updatedAt: timetable?.updatedAt || null,
    isSample: Boolean(timetable?.isSample),
    attendanceTarget: ATTENDANCE_THRESHOLD,
  };

  if (!timetable) {
    return res.json({ success: true, data: { meta, periods: [], breaks: [], days: [] } });
  }

  // Attendance per course, from the same records My Attendance reads.
  const attendanceRows = await Attendance.aggregate([
    { $match: { student: new mongoose.Types.ObjectId(String(studentId)) } },
    {
      $group: {
        _id: '$course',
        total: { $sum: 1 },
        attended: { $sum: { $cond: [{ $in: ['$status', ['present', 'late']] }, 1, 0] } },
      },
    },
  ]);

  const attendanceByCourse = new Map(
    attendanceRows.map((row) => [
      String(row._id),
      {
        attended: row.attended,
        total: row.total,
        pct: percentage(row.attended, row.total),
      },
    ])
  );

  const periods = [...(timetable.periods || [])].sort((a, b) => a.index - b.index);

  const days = [1, 2, 3, 4, 5, 6].map((day) => {
    const slots = (timetable.slots || [])
      .filter((slot) => slot.day === day && slot.course)
      .sort((a, b) => a.period - b.period)
      .map((slot) => {
        const periodInfo = periods.find((period) => period.index === slot.period);
        const attendance = attendanceByCourse.get(String(slot.course._id)) || {
          attended: 0,
          total: 0,
          pct: 0,
        };

        return {
          id: `${day}-${slot.period}-${slot.course.code}`,
          day,
          period: slot.period,
          start: periodInfo?.start || '',
          end: periodInfo?.end || '',
          course: {
            id: slot.course._id,
            code: slot.course.code,
            title: slot.course.title,
            credits: slot.course.credits,
          },
          faculty: slot.faculty || '',
          room: slot.room || '',
          kind: slot.kind || 'theory',
          cancelled: Boolean(slot.cancelled),
          note: slot.note || '',
          attendance,
        };
      });

    return { day, label: DAY_LABELS[day], slots };
  });

  res.json({
    success: true,
    data: {
      meta,
      periods,
      breaks: timetable.breaks || [],
      days,
    },
  });
}

/**
 * GET /api/me/faculty-timetable
 * The signed-in faculty member's own classes, read from the same published
 * timetable documents the student view uses. A slot belongs to the faculty
 * named on the slot (falling back to the course's faculty when the slot has
 * no name). The faculty member comes from the token, so the request takes
 * no id and cannot be pointed at another teacher.
 */
export async function facultyTimetable(req, res) {
  if (req.user.role !== 'faculty' || !req.faculty) {
    return res
      .status(403)
      .json({ success: false, message: 'This account is not linked to a faculty record' });
  }

  const facultyName = String(req.faculty.name || '').trim();
  const nameKey = facultyName.toLowerCase();

  const timetables = await Timetable.find({
    status: 'published',
    $or: [{ 'slots.faculty': facultyName }, { 'slots.faculty': { $in: ['', null] } }],
  })
    .populate('slots.course', 'code title credits faculty department')
    .sort({ academicYear: -1, semester: 1, section: 1 })
    .lean();

  const mine = timetables
    .map((timetable) => ({
      ...timetable,
      slots: (timetable.slots || []).filter((slot) => {
        if (!slot.course) return false;
        const assigned = String(slot.faculty || '').trim().toLowerCase();
        if (assigned) return assigned === nameKey;
        return String(slot.course.faculty || '').trim().toLowerCase() === nameKey;
      }),
    }))
    .filter((timetable) => timetable.slots.length > 0);

  const periodMap = new Map();
  const breakMap = new Map();

  mine.forEach((timetable) => {
    (timetable.periods || []).forEach((period) => {
      if (!periodMap.has(period.index)) periodMap.set(period.index, period);
    });
    (timetable.breaks || []).forEach((item) => {
      const key = `${item.day || 'all'}-${item.label}-${item.start}-${item.end}`;
      if (!breakMap.has(key)) breakMap.set(key, item);
    });
  });

  const periods = [...periodMap.values()].sort((a, b) => a.index - b.index);
  const breaks = [...breakMap.values()];

  const classes = [];

  mine.forEach((timetable) => {
    const ownPeriods = new Map((timetable.periods || []).map((period) => [period.index, period]));

    timetable.slots.forEach((slot) => {
      const periodInfo = ownPeriods.get(slot.period) || periodMap.get(slot.period);

      classes.push({
        id: `${timetable._id}-${slot.day}-${slot.period}-${slot.course.code}-${timetable.section}`,
        day: slot.day,
        period: slot.period,
        start: periodInfo?.start || '',
        end: periodInfo?.end || '',
        course: {
          id: slot.course._id,
          code: slot.course.code,
          title: slot.course.title,
          credits: slot.course.credits,
        },
        faculty: slot.faculty || slot.course.faculty || '',
        room: slot.room || '',
        kind: slot.kind || 'theory',
        cancelled: Boolean(slot.cancelled),
        note: slot.note || '',
        section: timetable.section,
        semester: timetable.semester,
        department: timetable.department,
        academicYear: timetable.academicYear,
        isSample: Boolean(timetable.isSample),
        publishedAt: timetable.publishedAt || null,
        updatedAt: timetable.updatedAt || null,
        timetableId: timetable._id,
      });
    });
  });

  classes.sort(
    (a, b) =>
      a.day - b.day ||
      a.period - b.period ||
      String(a.section).localeCompare(String(b.section)) ||
      String(a.course.code).localeCompare(String(b.course.code))
  );

  const academicYears = [...new Set(classes.map((item) => item.academicYear))].sort().reverse();
  const thisYear = currentAcademicYear();
  const publishedDates = mine
    .map((timetable) => timetable.publishedAt)
    .filter(Boolean)
    .sort((a, b) => new Date(b) - new Date(a));
  const updatedDates = mine
    .map((timetable) => timetable.updatedAt)
    .filter(Boolean)
    .sort((a, b) => new Date(b) - new Date(a));

  res.json({
    success: true,
    data: {
      meta: {
        faculty: {
          name: req.faculty.name,
          employeeId: req.faculty.employeeId,
          department: req.faculty.department,
          designation: req.faculty.designation,
        },
        academicYears,
        defaultAcademicYear: academicYears.includes(thisYear)
          ? thisYear
          : academicYears[0] || thisYear,
        publishedAt: publishedDates[0] || null,
        updatedAt: updatedDates[0] || null,
        isSample: mine.some((timetable) => timetable.isSample),
      },
      periods,
      breaks,
      classes,
    },
  });
}
