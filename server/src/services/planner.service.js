import Attendance from '../models/Attendance.js';
import Mark from '../models/Mark.js';
import Assignment from '../models/Assignment.js';
import Submission from '../models/Submission.js';
import AcademicEvent from '../models/AcademicEvent.js';
import Student from '../models/Student.js';
import { percentage } from '../utils/academic.js';

const CAMPUS_TZ = 'Asia/Kolkata';
const DAY = 24 * 60 * 60 * 1000;

/** YYYY-MM-DD in the campus timezone. */
export function isoDay(value) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: CAMPUS_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(value));
}

/** Monday of the week that holds this date, as YYYY-MM-DD. */
export function weekStartOf(value) {
  const date = new Date(value);
  const day = date.getDay(); // 0 = Sunday
  const diff = day === 0 ? 6 : day - 1;
  return isoDay(date.getTime() - diff * DAY);
}

/**
 * Picks the topics that deserve time, worst subject first, then work due soon
 * and examinations. Each task has a reason, so the plan is explainable.
 */
export async function buildTasks(studentId) {
  const student = await Student.findById(studentId).populate('courses', 'code title').lean();
  if (!student) return { student: null, tasks: [] };

  const courseIds = student.courses.map((course) => course._id);

  const [attendance, marks, assignments, submissions, events] = await Promise.all([
    Attendance.aggregate([
      { $match: { student: student._id } },
      {
        $group: {
          _id: '$course',
          total: { $sum: 1 },
          present: { $sum: { $cond: [{ $in: ['$status', ['present', 'late']] }, 1, 0] } },
        },
      },
    ]),
    Mark.aggregate([
      { $match: { student: student._id } },
      {
        $group: {
          _id: '$course',
          average: { $avg: { $multiply: [{ $divide: ['$score', '$maxScore'] }, 100] } },
        },
      },
    ]),
    Assignment.find({ course: { $in: courseIds } }).populate('course', 'code title').lean(),
    Submission.find({ student: student._id }).select('assignment').lean(),
    AcademicEvent.find({
      date: { $gte: new Date(), $lte: new Date(Date.now() + 21 * DAY) },
      kind: 'exam',
    })
      .sort({ date: 1 })
      .lean(),
  ]);

  const attendanceMap = new Map(attendance.map((row) => [String(row._id), row]));
  const marksMap = new Map(marks.map((row) => [String(row._id), row.average]));
  const submitted = new Set(submissions.map((row) => String(row.assignment)));
  const now = Date.now();

  const courses = student.courses.map((course) => {
    const row = attendanceMap.get(String(course._id)) || { total: 0, present: 0 };
    return {
      id: String(course._id),
      code: course.code,
      title: course.title,
      attendancePct: percentage(row.present, row.total),
      score: Math.round((marksMap.get(String(course._id)) || 0) * 10) / 10,
    };
  });

  const tasks = [];

  // 1. Overdue and near work comes first: it has a deadline.
  assignments
    .filter((assignment) => !submitted.has(String(assignment._id)))
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
    .slice(0, 5)
    .forEach((assignment) => {
      const overdue = new Date(assignment.dueDate).getTime() < now;
      tasks.push({
        course: assignment.course?._id,
        courseCode: assignment.course?.code,
        title: `${overdue ? 'Finish' : 'Work on'}: ${assignment.title}`,
        reason: overdue
          ? 'Overdue assignment — submit it first'
          : `Due ${new Date(assignment.dueDate).toDateString()}`,
      });
    });

  // 2. Examinations in the next three weeks.
  events.slice(0, 3).forEach((event) => {
    tasks.push({
      title: `Revise for ${event.title}`,
      reason: `Exam on ${new Date(event.date).toDateString()}`,
    });
  });

  // 3. Weakest subjects, lowest score first.
  [...courses]
    .sort((a, b) => a.score - b.score || a.attendancePct - b.attendancePct)
    .slice(0, 3)
    .forEach((course) => {
      tasks.push({
        course: course.id,
        courseCode: course.code,
        title: `Practice problems: ${course.title}`,
        reason:
          course.score < 50
            ? `Average ${course.score}% — below the pass line`
            : course.score < 70
              ? `Average ${course.score}% — needs steady practice`
              : `Average ${course.score}% — keep this subject warm`,
      });
    });

  return { student, courses, tasks };
}

/**
 * Lays tasks into real hours between the student's start and end hour.
 * Sessions never overlap: each one starts when the previous one ends.
 */
export function scheduleSessions({ tasks, preferences, fromDate }) {
  const start = preferences?.startHour ?? 17;
  const end = preferences?.endHour ?? 21;
  const minutes = preferences?.sessionMinutes ?? 45;
  const perDay = Math.max(1, preferences?.maxSessionsPerDay ?? 2);

  const sessions = [];
  if (tasks.length === 0) return sessions;

  let taskIndex = 0;

  for (let day = 0; day < 7 && taskIndex < tasks.length; day += 1) {
    const date = isoDay(fromDate.getTime() + day * DAY);
    let cursor = start * 60;
    const dayEnd = end * 60;
    let placed = 0;

    while (placed < perDay && taskIndex < tasks.length && cursor + minutes <= dayEnd) {
      const task = tasks[taskIndex];
      sessions.push({
        date,
        start: Math.floor(cursor / 60),
        minutes,
        course: task.course,
        courseCode: task.courseCode,
        title: task.title,
        reason: task.reason,
      });
      cursor += minutes + 15;
      taskIndex += 1;
      placed += 1;
    }
  }

  return sessions;
}
