import { getDBState } from '../config/db.js';
import Student from '../models/Student.js';
import Course from '../models/Course.js';
import Attendance from '../models/Attendance.js';
import Mark from '../models/Mark.js';
import Activity from '../models/Activity.js';
import AcademicEvent from '../models/AcademicEvent.js';

/** Live system status, used by the administration section. */
export async function getStatus(req, res) {
  const [students, courses, attendance, marks, activities, events] = await Promise.all([
    Student.countDocuments(),
    Course.countDocuments(),
    Attendance.countDocuments(),
    Mark.countDocuments(),
    Activity.countDocuments(),
    AcademicEvent.countDocuments(),
  ]);

  res.json({
    success: true,
    data: {
      database: getDBState(),
      environment: process.env.NODE_ENV || 'development',
      uptimeSeconds: Math.round(process.uptime()),
      node: process.version,
      checkedAt: new Date().toISOString(),
      counts: { students, courses, attendance, marks, activities, events },
    },
  });
}
