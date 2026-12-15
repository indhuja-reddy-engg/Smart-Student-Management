import mongoose from 'mongoose';
import Student from '../models/Student.js';
import Faculty from '../models/Faculty.js';
import Course from '../models/Course.js';
import Attendance from '../models/Attendance.js';
import Mark from '../models/Mark.js';
import Activity from '../models/Activity.js';
import Assignment from '../models/Assignment.js';
import Submission from '../models/Submission.js';
import Intervention from '../models/Intervention.js';
import { percentage, riskLevel } from '../utils/academic.js';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const sortFields = {
  name: 'name',
  rollNumber: 'rollNumber',
  attendance: 'attendancePct',
  score: 'averageScore',
  semester: 'semester',
};

export async function listStudents(req, res) {
  const {
    q = '',
    course = '',
    risk = '',
    sort = 'name',
    direction = 'asc',
    page = '1',
    limit = '10',
  } = req.query;

  const pageNumber = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(limit) || 10));

  const match = { status: { $nin: ['graduated', 'inactive'] } };

  if (q.trim()) {
    const search = escapeRegex(q.trim());
    match.$or = [
      { name: { $regex: search, $options: 'i' } },
      { rollNumber: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }

  const allowed = req.facultyCourseIds || [];

  if (mongoose.isValidObjectId(course)) {
    if (
      req.user.role === 'faculty' &&
      !allowed.some((id) => String(id) === String(course))
    ) {
      return res.json({
        success: true,
        data: [],
        pagination: { page: pageNumber, limit: pageSize, total: 0, pages: 1 },
      });
    }
    match.courses = new mongoose.Types.ObjectId(course);
  } else if (req.user.role === 'faculty') {
    match.courses = { $in: allowed };
  }

  const sortKey = sortFields[sort] || 'name';
  const sortDir = direction === 'desc' ? -1 : 1;

  const pipeline = [
    { $match: match },
    {
      $lookup: {
        from: 'attendances',
        let: { sid: '$_id' },
        pipeline: [
          { $match: { $expr: { $eq: ['$student', '$$sid'] } } },
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              present: {
                $sum: {
                  $cond: [{ $in: ['$status', ['present', 'late']] }, 1, 0],
                },
              },
            },
          },
        ],
        as: 'attendanceStats',
      },
    },
    {
      $lookup: {
        from: 'marks',
        let: { sid: '$_id' },
        pipeline: [
          { $match: { $expr: { $eq: ['$student', '$$sid'] } } },
          {
            $group: {
              _id: null,
              average: {
                $avg: {
                  $multiply: [{ $divide: ['$score', '$maxScore'] }, 100],
                },
              },
            },
          },
        ],
        as: 'markStats',
      },
    },
    {
      $addFields: {
        attendancePct: {
          $let: {
            vars: {
              total: { $ifNull: [{ $first: '$attendanceStats.total' }, 0] },
              present: { $ifNull: [{ $first: '$attendanceStats.present' }, 0] },
            },
            in: {
              $cond: [
                { $gt: ['$$total', 0] },
                {
                  $round: [
                    { $multiply: [{ $divide: ['$$present', '$$total'] }, 100] },
                    1,
                  ],
                },
                0,
              ],
            },
          },
        },
        averageScore: {
          $round: [{ $ifNull: [{ $first: '$markStats.average' }, 0] }, 1],
        },
        courseCount: { $size: '$courses' },
      },
    },
    { $project: { attendanceStats: 0, markStats: 0, courses: 0 } },
  ];

  const lowAttendance = { $lt: ['$attendancePct', 75] };
  const lowScore = { $lt: ['$averageScore', 50] };

  if (risk === 'at-risk') {
    pipeline.push({ $match: { $expr: { $or: [lowAttendance, lowScore] } } });
  } else if (risk === 'critical') {
    pipeline.push({ $match: { $expr: { $and: [lowAttendance, lowScore] } } });
  } else if (risk === 'healthy') {
    pipeline.push({
      $match: {
        $expr: {
          $and: [
            { $gte: ['$attendancePct', 75] },
            { $gte: ['$averageScore', 50] },
          ],
        },
      },
    });
  }

  pipeline.push(
    { $sort: { [sortKey]: sortDir, name: 1 } },
    {
      $facet: {
        rows: [
          { $skip: (pageNumber - 1) * pageSize },
          { $limit: pageSize },
        ],
        meta: [{ $count: 'total' }],
      },
    }
  );

  const [result] = await Student.aggregate(pipeline);
  const total = result.meta[0]?.total || 0;

  const rows = result.rows.map((row) => ({
    id: row._id,
    rollNumber: row.rollNumber,
    name: row.name,
    email: row.email,
    program: row.program,
    semester: row.semester,
    section: row.section,
    status: row.status,
    courseCount: row.courseCount,
    attendancePct: row.attendancePct,
    averageScore: row.averageScore,
    risk: riskLevel(row.attendancePct, row.averageScore),
  }));

  res.json({
    success: true,
    data: rows,
    pagination: {
      page: pageNumber,
      limit: pageSize,
      total,
      pages: Math.max(1, Math.ceil(total / pageSize)),
    },
  });
}

export async function getStudent(req, res) {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid student id',
    });
  }

  if (
    req.user.role === 'student' &&
    String(req.user.student?._id) !== String(id)
  ) {
    return res.status(403).json({
      success: false,
      message: 'You can only view your own record',
    });
  }

  const student = await Student.findById(id)
    .populate('courses', 'code title faculty credits')
    .populate('mentor', 'name email designation employeeId department office')
    .lean();

  if (!student) {
    return res.status(404).json({
      success: false,
      message: 'Student not found',
    });
  }

  if (req.user.role === 'faculty') {
    const teaches = student.courses.some((course) =>
      (req.facultyCourseIds || []).some(
        (courseId) => String(courseId) === String(course._id)
      )
    );

    const isMentor =
      req.faculty &&
      String(student.mentor?._id) === String(req.faculty._id);

    if (!teaches && !isMentor) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to view this student',
      });
    }
  }

  const [
    attendanceByCourse,
    marks,
    recent,
    assignmentRows,
    submissionRows,
    interventions,
  ] = await Promise.all([
    Attendance.aggregate([
      { $match: { student: new mongoose.Types.ObjectId(id) } },
      {
        $group: {
          _id: '$course',
          total: { $sum: 1 },
          present: {
            $sum: {
              $cond: [{ $in: ['$status', ['present', 'late']] }, 1, 0],
            },
          },
        },
      },
    ]),
    Mark.find({ student: id }).populate('course', 'code title').lean(),
    Attendance.find({ student: id })
      .sort({ date: -1 })
      .limit(12)
      .populate('course', 'code')
      .lean(),
    Assignment.find({
      course: { $in: student.courses.map((course) => course._id) },
    })
      .populate('course', 'code')
      .sort({ dueDate: -1 })
      .lean(),
    Submission.find({ student: id }).lean(),
    Intervention.find({ student: id }).sort({ createdAt: -1 }).lean(),
  ]);

  const attendanceMap = new Map(
    attendanceByCourse.map((row) => [String(row._id), row])
  );

  const courses = student.courses.map((course) => {
    const stats = attendanceMap.get(String(course._id)) || {
      total: 0,
      present: 0,
    };

    const courseMarks = marks.filter(
      (mark) => String(mark.course?._id) === String(course._id)
    );

    const attendancePct = percentage(stats.present, stats.total);
    const scored = courseMarks.reduce((sum, mark) => sum + mark.score, 0);
    const maxScored = courseMarks.reduce(
      (sum, mark) => sum + mark.maxScore,
      0
    );

    return {
      id: course._id,
      code: course.code,
      title: course.title,
      faculty: course.faculty,
      credits: course.credits,
      attendancePct,
      sessions: stats.total,
      score: maxScored ? percentage(scored, maxScored) : 0,
      assessments: courseMarks.length,
    };
  });

  const totalSessions = attendanceByCourse.reduce(
    (sum, row) => sum + row.total,
    0
  );
  const totalPresent = attendanceByCourse.reduce(
    (sum, row) => sum + row.present,
    0
  );

  const attendancePct = percentage(totalPresent, totalSessions);

  const averageScore =
    courses.length > 0
      ? Math.round(
          (courses.reduce((sum, course) => sum + course.score, 0) /
            courses.length) *
            10
        ) / 10
      : 0;

  res.json({
    success: true,
    data: {
      id: student._id,
      rollNumber: student.rollNumber,
      name: student.name,
      email: student.email,
      phone: student.phone,
      program: student.program,
      department: student.department,
      semester: student.semester,
      section: student.section,
      batch: student.batch,
      advisor: student.advisor,
      mentor: student.mentor
        ? {
            id: student.mentor._id,
            name: student.mentor.name,
            email: student.mentor.email,
            designation: student.mentor.designation,
            employeeId: student.mentor.employeeId,
            department: student.mentor.department,
            office: student.mentor.office,
          }
        : null,
      status: student.status,
      joinedOn: student.joinedOn,
      attendancePct,
      averageScore,
      risk: riskLevel(attendancePct, averageScore),
      courses,
      recentAttendance: recent.map((row) => ({
        id: row._id,
        date: row.date,
        status: row.status,
        course: row.course?.code,
      })),
      assignments: assignmentRows.map((assignment) => {
        const mine = submissionRows.find(
          (row) => String(row.assignment) === String(assignment._id)
        );

        return {
          id: assignment._id,
          title: assignment.title,
          course: assignment.course?.code,
          dueDate: assignment.dueDate,
          maxMarks: assignment.maxMarks,
          status: mine ? mine.status : 'not submitted',
          late: mine?.late || false,
          marks: mine?.marks,
          feedback: mine?.feedback || '',
        };
      }),
      interventions: interventions.map((row) => ({
        id: row._id,
        authorName: row.authorName,
        area: row.area,
        note: row.note,
        recommendation: row.recommendation,
        riskBand: row.riskBand,
        resolved: row.resolved,
        createdAt: row.createdAt,
      })),
    },
  });
}

export async function createStudent(req, res) {
  const {
    name,
    rollNumber,
    email,
    phone,
    program = 'B.Tech',
    department = 'Computer Science',
    semester = 5,
    section = 'A',
    batch = '2023–27',
    advisor = 'Dr. Meera Iyer',
  } = req.body || {};

  if (!name || !rollNumber || !email) {
    return res.status(400).json({
      success: false,
      message: 'Name, roll number and email are required',
    });
  }

  const courses = await Course.find({
    semester: Number(semester),
  })
    .select('_id')
    .lean();

  try {
    const student = await Student.create({
      name: name.trim(),
      rollNumber: rollNumber.trim().toUpperCase(),
      email: email.trim().toLowerCase(),
      phone,
      program,
      department,
      semester: Number(semester),
      section,
      batch,
      advisor,
      courses: courses.map((course) => course._id),
    });

    await Activity.create({
      actor: 'Admin User',
      action: `Enrolled ${student.name} into Semester ${student.semester}`,
      target: student.rollNumber,
      type: 'enrollment',
    });

    res.status(201).json({ success: true, data: student });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'That roll number or email is already in use',
      });
    }
    throw error;
  }
}

export async function updateStudent(req, res) {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid student id',
    });
  }

  const allowedFields = [
    'name',
    'rollNumber',
    'email',
    'phone',
    'program',
    'department',
    'semester',
    'section',
    'batch',
    'advisor',
  ];

  const updates = {};

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  }

  if (updates.name !== undefined) {
    updates.name = String(updates.name).trim();
  }

  if (updates.rollNumber !== undefined) {
    updates.rollNumber = String(updates.rollNumber).trim().toUpperCase();
  }

  if (updates.email !== undefined) {
    updates.email = String(updates.email).trim().toLowerCase();
  }

  if (updates.name !== undefined && !updates.name) {
    return res.status(400).json({
      success: false,
      message: 'Name cannot be empty',
    });
  }

  if (updates.rollNumber !== undefined && !updates.rollNumber) {
    return res.status(400).json({
      success: false,
      message: 'Roll number cannot be empty',
    });
  }

  if (updates.email !== undefined && !updates.email) {
    return res.status(400).json({
      success: false,
      message: 'Email cannot be empty',
    });
  }

  if (updates.semester !== undefined) {
    updates.semester = Number(updates.semester);

    if (
      !Number.isInteger(updates.semester) ||
      updates.semester < 1 ||
      updates.semester > 8
    ) {
      return res.status(400).json({
        success: false,
        message: 'Semester must be between 1 and 8',
      });
    }
  }

  try {
    const student = await Student.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found',
      });
    }

    await Activity.create({
      actor: req.user.name || 'Admin User',
      action: `Updated student ${student.name}`,
      target: student.rollNumber,
      type: 'enrollment',
    });

    return res.json({ success: true, data: student });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'That roll number or email is already in use',
      });
    }

    throw error;
  }
}

export async function deactivateStudent(req, res) {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid student id',
    });
  }

  const student = await Student.findByIdAndUpdate(
    id,
    { status: 'inactive' },
    { new: true, runValidators: true }
  );

  if (!student) {
    return res.status(404).json({
      success: false,
      message: 'Student not found',
    });
  }

  await Activity.create({
    actor: req.user.name || 'Admin User',
    action: `Deactivated student ${student.name}`,
    target: student.rollNumber,
    type: 'system',
  });

  return res.json({
    success: true,
    message: 'Student deactivated successfully',
    data: student,
  });
}

export async function assignMentor(req, res) {
  const { id } = req.params;
  const { mentorId } = req.body || {};

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid student id',
    });
  }

  if (mentorId === undefined) {
    return res.status(400).json({
      success: false,
      message: 'Mentor ID is required. Send null to remove a mentor.',
    });
  }

  const student = await Student.findById(id);

  if (!student) {
    return res.status(404).json({
      success: false,
      message: 'Student not found',
    });
  }

  let mentor = null;

  if (mentorId !== null) {
    if (!mongoose.isValidObjectId(mentorId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid mentor id',
      });
    }

    mentor = await Faculty.findOne({
      _id: mentorId,
      status: 'active',
    });

    if (!mentor) {
      return res.status(404).json({
        success: false,
        message: 'Active faculty mentor not found',
      });
    }
  }

  student.mentor = mentor?._id || null;
  await student.save();

  await Activity.create({
    actor: req.user.name || 'Admin User',
    action: mentor
      ? `Assigned ${mentor.name} as mentor to ${student.name}`
      : `Removed mentor from ${student.name}`,
    target: student.rollNumber,
    type: 'system',
  });

  return res.json({
    success: true,
    message: 'Mentor assignment updated successfully',
    data: {
      studentId: student._id,
      mentor: mentor
        ? {
            id: mentor._id,
            name: mentor.name,
            email: mentor.email,
            designation: mentor.designation,
            department: mentor.department,
            office: mentor.office,
          }
        : null,
    },
  });
}
