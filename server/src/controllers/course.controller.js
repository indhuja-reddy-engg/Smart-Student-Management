import Course from '../models/Course.js';
import Attendance from '../models/Attendance.js';
import Mark from '../models/Mark.js';
import Student from '../models/Student.js';
import { percentage } from '../utils/academic.js';

/** Course list with real attendance and score averages per course. */
export async function listCourses(req, res) {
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
          assessments: { $sum: 1 },
        },
      },
    ]),
    Student.aggregate([
      { $unwind: '$courses' },
      { $group: { _id: '$courses', students: { $sum: 1 } } },
    ]),
  ]);

  const attendanceMap = new Map(attendance.map((row) => [String(row._id), row]));
  const marksMap = new Map(marks.map((row) => [String(row._id), row]));
  const enrolmentMap = new Map(enrolment.map((row) => [String(row._id), row.students]));

  res.json({
    success: true,
    data: courses.map((course) => {
      const att = attendanceMap.get(String(course._id)) || { total: 0, present: 0 };
      const mark = marksMap.get(String(course._id)) || { average: 0, assessments: 0 };

      return {
        id: course._id,
        code: course.code,
        title: course.title,
        faculty: course.faculty,
        department: course.department,
        credits: course.credits,
        semester: course.semester,
        students: enrolmentMap.get(String(course._id)) || 0,
        sessions: att.total,
        attendancePct: percentage(att.present, att.total),
        averageScore: Math.round((mark.average || 0) * 10) / 10,
        assessments: mark.assessments,
      };
    }),
  });
}
