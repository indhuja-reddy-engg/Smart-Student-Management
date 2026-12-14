import mongoose from 'mongoose';
import Assignment from '../models/Assignment.js';
import Submission from '../models/Submission.js';
import Course from '../models/Course.js';
import Student from '../models/Student.js';
import { notifyCourseStudents } from '../services/notify.service.js';
import { facultyTeaches } from '../middleware/auth.js';

const isDate = (value) => !Number.isNaN(new Date(value).getTime());

/** Course ids the signed-in person may read. */
async function visibleCourseIds(req) {
  if (req.user.role === 'admin') {
    const courses = await Course.find().select('_id').lean();
    return courses.map((course) => course._id);
  }

  if (req.user.role === 'faculty') {
    return req.facultyCourseIds || [];
  }

  return req.user.student?.courses || [];
}

/**
 * GET /api/assignments
 * Admin: every assignment. Faculty: their courses. Student: enrolled courses,
 * with their own submission attached.
 */
export async function listAssignments(req, res) {
  const courseIds = await visibleCourseIds(req);

  const assignments = await Assignment.find({ course: { $in: courseIds } })
    .sort({ dueDate: 1 })
    .populate('course', 'code title faculty')
    .lean();

  if (assignments.length === 0) {
    return res.json({ success: true, data: [] });
  }

  const submissions = await Submission.find({
    assignment: { $in: assignments.map((row) => row._id) },
  }).lean();

  const byAssignment = new Map();
  submissions.forEach((row) => {
    const list = byAssignment.get(String(row.assignment)) || [];
    list.push(row);
    byAssignment.set(String(row.assignment), list);
  });

  const studentId = req.user.student?._id ? String(req.user.student._id) : null;

  const data = assignments.map((assignment) => {
    const rows = byAssignment.get(String(assignment._id)) || [];
    const base = {
      id: assignment._id,
      title: assignment.title,
      description: assignment.description,
      dueDate: assignment.dueDate,
      maxMarks: assignment.maxMarks,
      published: assignment.published,
      createdByName: assignment.createdByName,
      course: assignment.course,
      submissionCount: rows.length,
      gradedCount: rows.filter((row) => row.status === 'graded').length,
      lateCount: rows.filter((row) => row.late).length,
      overdue: new Date(assignment.dueDate).getTime() < Date.now(),
    };

    if (req.user.role === 'student') {
      const mine = studentId ? rows.find((row) => String(row.student) === studentId) : null;
      base.mySubmission = mine
        ? {
            id: mine._id,
            submittedAt: mine.submittedAt,
            late: mine.late,
            status: mine.status,
            marks: mine.marks,
            feedback: mine.feedback,
            content: mine.content,
            link: mine.link,
          }
        : null;
    }

    return base;
  });

  // Students care about work that is still open, so closed old work goes last.
  if (req.user.role === 'student') {
    data.sort((a, b) => {
      const aOpen = !a.mySubmission && !a.overdue;
      const bOpen = !b.mySubmission && !b.overdue;
      if (aOpen !== bOpen) return aOpen ? -1 : 1;
      return new Date(a.dueDate) - new Date(b.dueDate);
    });
  }

  res.json({ success: true, data });
}

/** POST /api/assignments - admin or the faculty member who teaches the course. */
export async function createAssignment(req, res) {
  const { course, title, description = '', dueDate, maxMarks = 20 } = req.body || {};

  if (!mongoose.isValidObjectId(course)) {
    return res.status(400).json({ success: false, message: 'Choose a course' });
  }

  if (!title || !title.trim()) {
    return res.status(400).json({ success: false, message: 'A title is required' });
  }

  if (!dueDate || !isDate(dueDate)) {
    return res.status(400).json({ success: false, message: 'A valid deadline is required' });
  }

  if (!facultyTeaches(req, course)) {
    return res
      .status(403)
      .json({ success: false, message: 'You can only set work for your own courses' });
  }

  const courseDoc = await Course.findById(course).lean();

  if (!courseDoc) {
    return res.status(404).json({ success: false, message: 'Course not found' });
  }

  const assignment = await Assignment.create({
    course,
    title: title.trim(),
    description: description.trim(),
    dueDate: new Date(dueDate),
    maxMarks: Number(maxMarks),
    createdBy: req.user._id,
    createdByName: req.user.name,
  });

  await notifyCourseStudents(course, {
    title: `New assignment: ${assignment.title}`,
    message: `${courseDoc.code} · due ${new Date(assignment.dueDate).toDateString()}`,
    type: 'assignment',
    link: '/portal/assignments',
  });

  res.status(201).json({ success: true, data: assignment });
}

/** PATCH /api/assignments/:id */
export async function updateAssignment(req, res) {
  const assignment = await Assignment.findById(req.params.id);

  if (!assignment) {
    return res.status(404).json({ success: false, message: 'Assignment not found' });
  }

  if (!facultyTeaches(req, assignment.course)) {
    return res.status(403).json({ success: false, message: 'This is not your course' });
  }

  const { title, description, dueDate, maxMarks, published } = req.body || {};

  if (title !== undefined) assignment.title = String(title).trim();
  if (description !== undefined) assignment.description = String(description).trim();
  if (dueDate !== undefined) {
    if (!isDate(dueDate)) {
      return res.status(400).json({ success: false, message: 'A valid deadline is required' });
    }
    assignment.dueDate = new Date(dueDate);
  }
  if (maxMarks !== undefined) assignment.maxMarks = Number(maxMarks);
  if (published !== undefined) assignment.published = Boolean(published);

  await assignment.save();

  if (published === true) {
    await notifyCourseStudents(assignment.course, {
      title: `Assignment published: ${assignment.title}`,
      message: `Due ${new Date(assignment.dueDate).toDateString()}`,
      type: 'deadline',
      link: '/portal/assignments',
    });
  }

  res.json({ success: true, data: assignment });
}

/** DELETE /api/assignments/:id - removes its submissions too. */
export async function deleteAssignment(req, res) {
  const assignment = await Assignment.findById(req.params.id);

  if (!assignment) {
    return res.status(404).json({ success: false, message: 'Assignment not found' });
  }

  if (!facultyTeaches(req, assignment.course)) {
    return res.status(403).json({ success: false, message: 'This is not your course' });
  }

  await Promise.all([
    Submission.deleteMany({ assignment: assignment._id }),
    assignment.deleteOne(),
  ]);

  res.json({ success: true, message: 'Assignment removed' });
}

/** GET /api/assignments/:id/submissions - teaching staff only. */
export async function listSubmissions(req, res) {
  const assignment = await Assignment.findById(req.params.id).populate('course', 'code title').lean();

  if (!assignment) {
    return res.status(404).json({ success: false, message: 'Assignment not found' });
  }

  if (!facultyTeaches(req, assignment.course?._id || assignment.course)) {
    return res.status(403).json({ success: false, message: 'This is not your course' });
  }

  const roster = await Student.find({ courses: assignment.course._id, status: { $ne: 'graduated' } })
    .sort({ rollNumber: 1 })
    .select('name rollNumber section')
    .lean();

  const submissions = await Submission.find({ assignment: assignment._id }).lean();
  const map = new Map(submissions.map((row) => [String(row.student), row]));

  res.json({
    success: true,
    data: {
      assignment: {
        id: assignment._id,
        title: assignment.title,
        dueDate: assignment.dueDate,
        maxMarks: assignment.maxMarks,
        course: assignment.course,
      },
      rows: roster.map((student) => {
        const submission = map.get(String(student._id));
        return {
          studentId: student._id,
          name: student.name,
          rollNumber: student.rollNumber,
          section: student.section,
          submission: submission
            ? {
                id: submission._id,
                content: submission.content,
                link: submission.link,
                submittedAt: submission.submittedAt,
                late: submission.late,
                status: submission.status,
                marks: submission.marks,
                feedback: submission.feedback,
              }
            : null,
        };
      }),
    },
  });
}

/** POST /api/assignments/:id/submit - the signed-in student only. */
export async function submitAssignment(req, res) {
  const assignment = await Assignment.findById(req.params.id).populate('course', 'code').lean();

  if (!assignment) {
    return res.status(404).json({ success: false, message: 'Assignment not found' });
  }

  const studentId = req.user.student?._id;

  if (!studentId) {
    return res.status(403).json({ success: false, message: 'Only students can submit work' });
  }

  const enrolled = await Student.exists({ _id: studentId, courses: assignment.course._id });

  if (!enrolled) {
    return res.status(403).json({ success: false, message: 'You are not enrolled in this course' });
  }

  const { content = '', link = '' } = req.body || {};

  if (!String(content).trim() && !String(link).trim()) {
    return res
      .status(400)
      .json({ success: false, message: 'Add your answer or a link to your work' });
  }

  const late = new Date() > new Date(assignment.dueDate);

  const existing = await Submission.findOne({ assignment: assignment._id, student: studentId });

  if (existing && existing.status === 'graded') {
    return res
      .status(409)
      .json({ success: false, message: 'This submission is already graded and cannot change' });
  }

  const submission = existing || new Submission({ assignment: assignment._id, student: studentId });
  submission.content = String(content).trim();
  submission.link = String(link).trim();
  submission.submittedAt = new Date();
  submission.late = late;
  submission.status = 'submitted';
  await submission.save();

  res.status(201).json({ success: true, data: submission });
}

/** PATCH /api/assignments/:id/submissions/:submissionId - marks and feedback. */
export async function gradeSubmission(req, res) {
  const assignment = await Assignment.findById(req.params.id).lean();

  if (!assignment) {
    return res.status(404).json({ success: false, message: 'Assignment not found' });
  }

  if (!facultyTeaches(req, assignment.course)) {
    return res.status(403).json({ success: false, message: 'This is not your course' });
  }

  const submission = await Submission.findOne({
    _id: req.params.submissionId,
    assignment: assignment._id,
  });

  if (!submission) {
    return res.status(404).json({ success: false, message: 'Submission not found' });
  }

  const { marks, feedback = '' } = req.body || {};
  const value = Number(marks);

  if (!Number.isFinite(value) || value < 0 || value > assignment.maxMarks) {
    return res
      .status(400)
      .json({ success: false, message: `Marks must be between 0 and ${assignment.maxMarks}` });
  }

  submission.marks = value;
  submission.feedback = String(feedback).trim();
  submission.status = 'graded';
  submission.gradedAt = new Date();
  submission.gradedByName = req.user.name;
  await submission.save();

  const student = await Student.findById(submission.student).select('name').lean();

  res.json({
    success: true,
    data: { ...submission.toObject(), studentName: student?.name },
  });
}
