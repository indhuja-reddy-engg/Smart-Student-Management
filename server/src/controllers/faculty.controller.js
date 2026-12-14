import User from '../models/User.js';
import Faculty from '../models/Faculty.js';
import Course from '../models/Course.js';
import Student from '../models/Student.js';
import Attendance from '../models/Attendance.js';
import Mark from '../models/Mark.js';
import Submission from '../models/Submission.js';
import Assignment from '../models/Assignment.js';
import { percentage } from '../utils/academic.js';

/** Courses taught by a faculty member, matched on the name stored on the course. */
async function coursesFor(facultyName) {
  return Course.find({ faculty: facultyName }).lean();
}

/** Adds the live teaching figures to one faculty profile. */
async function withTeachingFigures(faculty) {
  const courses = await coursesFor(faculty.name);
  const courseIds = courses.map((course) => course._id);

  if (courseIds.length === 0) {
    return { ...faculty, courses: [], students: 0, attendancePct: 0, averageScore: 0, pendingEvaluations: 0 };
  }

  const [attendance, marks, enrolment, pending, assignments] = await Promise.all([
    Attendance.aggregate([
      { $match: { course: { $in: courseIds } } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          present: { $sum: { $cond: [{ $in: ['$status', ['present', 'late']] }, 1, 0] } },
        },
      },
    ]),
    Mark.aggregate([
      { $match: { course: { $in: courseIds } } },
      { $group: { _id: null, average: { $avg: { $multiply: [{ $divide: ['$score', '$maxScore'] }, 100] } } } },
    ]),
    Student.countDocuments({ courses: { $in: courseIds }, status: { $ne: 'graduated' } }),
    Assignment.find({ course: { $in: courseIds } }).select('_id').lean(),
    Assignment.countDocuments({ course: { $in: courseIds } }),
  ]);

  const assignmentIds = pending.map((row) => row._id);
  const pendingEvaluations = await Submission.countDocuments({
    assignment: { $in: assignmentIds },
    status: 'submitted',
  });

  const att = attendance[0] || { total: 0, present: 0 };

  return {
    ...faculty,
    courses: courses.map((course) => ({
      id: course._id,
      code: course.code,
      title: course.title,
      credits: course.credits,
      semester: course.semester,
    })),
    students: enrolment,
    attendancePct: percentage(att.present, att.total),
    averageScore: Math.round((marks[0]?.average || 0) * 10) / 10,
    pendingEvaluations,
    assignments,
  };
}

/** GET /api/faculty - admin sees all, a faculty member sees the directory. */
export async function listFaculty(req, res) {
  const faculty = await Faculty.find().sort({ name: 1 }).lean();
  const enriched = await Promise.all(faculty.map(withTeachingFigures));

  res.json({ success: true, data: enriched });
}

/** GET /api/faculty/:id */
export async function getFaculty(req, res) {
  const faculty = await Faculty.findById(req.params.id).lean();

  if (!faculty) {
    return res.status(404).json({ success: false, message: 'Faculty member not found' });
  }

  res.json({ success: true, data: await withTeachingFigures(faculty) });
}

/**
 * POST /api/faculty - admin only.
 * Creates the profile and a sign-in account in one step.
 */
export async function createFaculty(req, res) {
  const {
    name,
    email,
    employeeId,
    phone,
    department = 'Computer Science',
    designation = 'Assistant Professor',
    office,
    password = 'Faculty@123',
    courses = [],
  } = req.body || {};

  if (!name || !email || !employeeId) {
    return res
      .status(400)
      .json({ success: false, message: 'Name, email and employee id are required' });
  }

  try {
    const faculty = await Faculty.create({
      name: name.trim(),
      email: String(email).trim().toLowerCase(),
      employeeId: String(employeeId).trim().toUpperCase(),
      phone,
      department,
      designation,
      office,
    });

    const user = new User({
      name: faculty.name,
      email: faculty.email,
      role: 'faculty',
      faculty: faculty._id,
    });
    await user.setPassword(password);
    await user.save();

    // Assign any selected courses to this teacher.
    if (Array.isArray(courses) && courses.length > 0) {
      await Course.updateMany({ _id: { $in: courses } }, { faculty: faculty.name });
    }

    res.status(201).json({ success: true, data: await withTeachingFigures(faculty.toObject()) });
  } catch (error) {
    if (error.code === 11000) {
      return res
        .status(409)
        .json({ success: false, message: 'That employee id or email already exists' });
    }
    throw error;
  }
}
