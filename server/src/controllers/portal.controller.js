import mongoose from 'mongoose';
import Attendance from '../models/Attendance.js';
import Mark from '../models/Mark.js';
import Assignment from '../models/Assignment.js';
import Submission from '../models/Submission.js';
import AcademicEvent from '../models/AcademicEvent.js';
import Notification from '../models/Notification.js';
import Course from '../models/Course.js';
import Student from '../models/Student.js';
import { riskProfiles } from '../services/risk.service.js';
import { percentage, ATTENDANCE_THRESHOLD } from '../utils/academic.js';

const DAY = 24 * 60 * 60 * 1000;

/**
 * GET /api/me/summary
 * The whole student home page in one request: their own records only.
 * The student id comes from the token, never from the query string.
 */
export async function studentSummary(req, res) {
  const studentId = req.user.student?._id;

  if (!studentId) {
    return res
      .status(403)
      .json({ success: false, message: 'This account is not linked to a student record' });
  }

  const student = await Student.findById(studentId).populate('courses', 'code title faculty credits').lean();

  if (!student) {
    return res.status(404).json({ success: false, message: 'Student record not found' });
  }

  const courseIds = student.courses.map((course) => course._id);

  const [attendanceRows, marks, assignments, submissions, events, unread, profile] =
    await Promise.all([
      Attendance.aggregate([
        { $match: { student: new mongoose.Types.ObjectId(String(studentId)) } },
        {
          $group: {
            _id: '$course',
            total: { $sum: 1 },
            present: { $sum: { $cond: [{ $in: ['$status', ['present', 'late']] }, 1, 0] } },
          },
        },
      ]),
      Mark.find({ student: studentId }).populate('course', 'code title').sort({ recordedOn: -1 }).lean(),
      Assignment.find({ course: { $in: courseIds } }).populate('course', 'code title').lean(),
      Submission.find({ student: studentId }).lean(),
      AcademicEvent.find({ date: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) } })
        .sort({ date: 1 })
        .limit(6)
        .populate('course', 'code')
        .lean(),
      Notification.countDocuments({ user: req.user._id, read: false }),
      riskProfiles({ studentId }).then((rows) => rows[0] || null),
    ]);

  const attendanceMap = new Map(attendanceRows.map((row) => [String(row._id), row]));

  const totalSessions = attendanceRows.reduce((sum, row) => sum + row.total, 0);
  const totalPresent = attendanceRows.reduce((sum, row) => sum + row.present, 0);
  const attendancePct = percentage(totalPresent, totalSessions);

  const courses = student.courses.map((course) => {
    const row = attendanceMap.get(String(course._id)) || { total: 0, present: 0 };
    const courseMarks = marks.filter((mark) => String(mark.course?._id) === String(course._id));
    const scored = courseMarks.reduce((sum, mark) => sum + mark.score, 0);
    const maxScored = courseMarks.reduce((sum, mark) => sum + mark.maxScore, 0);

    return {
      id: course._id,
      code: course.code,
      title: course.title,
      faculty: course.faculty,
      credits: course.credits,
      attendancePct: percentage(row.present, row.total),
      sessions: row.total,
      score: maxScored ? percentage(scored, maxScored) : 0,
      assessments: courseMarks.length,
    };
  });

  const submitted = new Map(submissions.map((row) => [String(row.assignment), row]));
  const now = Date.now();

  const work = assignments
    .map((assignment) => {
      const mine = submitted.get(String(assignment._id));
      const due = new Date(assignment.dueDate).getTime();
      return {
        id: assignment._id,
        title: assignment.title,
        course: assignment.course?.code,
        courseTitle: assignment.course?.title,
        dueDate: assignment.dueDate,
        maxMarks: assignment.maxMarks,
        overdue: due < now,
        submission: mine
          ? {
              id: mine._id,
              status: mine.status,
              late: mine.late,
              marks: mine.marks,
              feedback: mine.feedback,
              submittedAt: mine.submittedAt,
            }
          : null,
      };
    })
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));

  res.json({
    success: true,
    data: {
      student: {
        id: student._id,
        name: student.name,
        rollNumber: student.rollNumber,
        email: student.email,
        department: student.department,
        semester: student.semester,
        section: student.section,
        advisor: student.advisor,
      },
      attendancePct,
      sessions: totalSessions,
      present: totalPresent,
      averageScore: profile?.averageScore ?? 0,
      risk: profile
        ? { band: profile.band, score: profile.riskScore, reasons: profile.reasons, recommendations: profile.recommendations }
        : null,
      courses,
      marks: marks.map((mark) => ({
        id: mark._id,
        course: mark.course?.code,
        title: mark.course?.title,
        assessment: mark.assessment,
        score: mark.score,
        maxScore: mark.maxScore,
        pct: percentage(mark.score, mark.maxScore),
        recordedOn: mark.recordedOn,
      })),
      assignments: work,
      pendingCount: work.filter((row) => !row.submission).length,
      overdueCount: work.filter((row) => !row.submission && row.overdue).length,
      gradedCount: work.filter((row) => row.submission?.status === 'graded').length,
      upcomingEvents: events,
      unreadNotifications: unread,
      thresholds: { attendance: ATTENDANCE_THRESHOLD },
    },
  });
}

/**
 * GET /api/me/faculty-summary
 * The faculty home page: only their courses and the students in them.
 */
export async function facultySummary(req, res) {
  if (req.user.role !== 'faculty' || !req.faculty) {
    return res
      .status(403)
      .json({ success: false, message: 'This account is not linked to a faculty record' });
  }

  const courseIds = req.facultyCourseIds || [];
  const courses = await Course.find({ _id: { $in: courseIds } }).sort({ code: 1 }).lean();

  const [attendance, marks, assignments, submissions, profiles] = await Promise.all([
    Attendance.aggregate([
      { $match: { course: { $in: courseIds } } },
      {
        $group: {
          _id: '$course',
          total: { $sum: 1 },
          present: { $sum: { $cond: [{ $in: ['$status', ['present', 'late']] }, 1, 0] } },
        },
      },
    ]),
    Mark.aggregate([
      { $match: { course: { $in: courseIds } } },
      {
        $group: {
          _id: '$course',
          average: { $avg: { $multiply: [{ $divide: ['$score', '$maxScore'] }, 100] } },
        },
      },
    ]),
    Assignment.find({ course: { $in: courseIds } }).sort({ dueDate: 1 }).populate('course', 'code title').lean(),
    Submission.find({ status: 'submitted' }).lean(),
    riskProfiles({ courseIds }),
  ]);

  const attendanceMap = new Map(attendance.map((row) => [String(row._id), row]));
  const marksMap = new Map(marks.map((row) => [String(row._id), row.average]));

  const assignmentIds = new Set(assignments.map((row) => String(row._id)));
  const pending = submissions.filter((row) => assignmentIds.has(String(row.assignment)));

  const students = await Student.countDocuments({ courses: { $in: courseIds }, status: { $ne: 'graduated' } });

  res.json({
    success: true,
    data: {
      faculty: {
        name: req.faculty.name,
        employeeId: req.faculty.employeeId,
        department: req.faculty.department,
        designation: req.faculty.designation,
      },
      courses: courses.map((course) => {
        const row = attendanceMap.get(String(course._id)) || { total: 0, present: 0 };
        return {
          id: course._id,
          code: course.code,
          title: course.title,
          credits: course.credits,
          students: null,
          attendancePct: percentage(row.present, row.total),
          sessions: row.total,
          averageScore: Math.round((marksMap.get(String(course._id)) || 0) * 10) / 10,
        };
      }),
      students,
      pendingEvaluations: pending.length,
      attention: profiles
        .filter((profile) => profile.band !== 'low')
        .sort((a, b) => b.riskScore - a.riskScore)
        .slice(0, 6),
      upcomingDeadlines: assignments
        .filter((row) => new Date(row.dueDate).getTime() >= Date.now() - 2 * DAY)
        .slice(0, 5)
        .map((row) => ({
          id: row._id,
          title: row.title,
          course: row.course?.code,
          dueDate: row.dueDate,
        })),
    },
  });
}
