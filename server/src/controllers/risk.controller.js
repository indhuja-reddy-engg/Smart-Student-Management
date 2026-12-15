import Intervention from '../models/Intervention.js';
import Attendance from '../models/Attendance.js';
import Mark from '../models/Mark.js';
import Assignment from '../models/Assignment.js';
import Submission from '../models/Submission.js';
import Course from '../models/Course.js';
import Student from '../models/Student.js';
import mongoose from 'mongoose';
import { riskProfiles, filterByBand, RISK_RULES } from '../services/risk.service.js';
import { buildRiskPrediction } from '../services/riskPrediction.service.js';
import { percentage } from '../utils/academic.js';

/** Course scope for the signed-in person. */
function scope(req) {
  if (req.user.role === 'faculty') return req.facultyCourseIds || [];
  return [];
}

/**
 * GET /api/risk
 * Every student with a risk band, the reason for it and a recommendation.
 */
export async function getRiskCentre(req, res) {
  const { band = '', q = '' } = req.query;
  const profiles = await riskProfiles({ courseIds: scope(req) });

  const search = q.trim().toLowerCase();
  const searched = search
    ? profiles.filter(
        (profile) =>
          profile.name.toLowerCase().includes(search) ||
          profile.rollNumber.toLowerCase().includes(search)
      )
    : profiles;

  const filtered = filterByBand(searched, band);

  const counts = {
    low: profiles.filter((profile) => profile.band === 'low').length,
    medium: profiles.filter((profile) => profile.band === 'medium').length,
    high: profiles.filter((profile) => profile.band === 'high').length,
    total: profiles.length,
  };

  const severity = { high: 0, medium: 1, low: 2 };

  res.json({
    success: true,
    data: {
      rules: RISK_RULES,
      counts,
      students: filtered.sort(
        (a, b) => severity[a.band] - severity[b.band] || b.riskScore - a.riskScore
      ),
    },
  });
}

/**
 * GET /api/risk/:studentId
 * One profile plus the history that explains the classification:
 * monthly attendance and per-assessment marks.
 */
export async function getRiskStudent(req, res) {
  const { studentId } = req.params;
  const [profile] = await riskProfiles({ studentId });

  if (!profile) {
    return res.status(404).json({ success: false, message: 'Student not found' });
  }

  const student = await Student.findById(profile.id).select('courses').lean();

  // A faculty member may open only a student enrolled in one of their courses.
  if (req.user.role === 'faculty') {
    const teaches = (student?.courses || []).some((courseId) =>
      (req.facultyCourseIds || []).some((id) => String(id) === String(courseId))
    );

    if (!teaches) {
      return res
        .status(403)
        .json({ success: false, message: 'This student is not in your courses' });
    }
  }

  const [monthly, marks, assignments, submissions, interventions] = await Promise.all([
    Attendance.aggregate([
      { $match: { student: profile.id } },
      {
        $group: {
          _id: { $dateTrunc: { date: '$date', unit: 'month', timezone: 'Asia/Kolkata' } },
          total: { $sum: 1 },
          present: { $sum: { $cond: [{ $in: ['$status', ['present', 'late']] }, 1, 0] } },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Mark.find({ student: profile.id }).populate('course', 'code title').sort({ recordedOn: 1 }).lean(),
    Assignment.find({ course: { $in: student?.courses || [] } }).select('_id').lean(),
    Submission.find({ student: profile.id }).select('assignment').lean(),
    Intervention.find({ student: profile.id }).sort({ createdAt: -1 }).lean(),
  ]);

  const submitted = new Set(submissions.map((row) => String(row.assignment)));
  const pendingIds = assignments
    .map((row) => String(row._id))
    .filter((id) => !submitted.has(id));

  res.json({
    success: true,
    data: {
      ...profile,
      monthly: monthly.map((row) => ({
        month: row._id,
        attendancePct: percentage(row.present, row.total),
        sessions: row.total,
      })),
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
      courseList: (student?.courses || []).map(String),
      pendingAssignments: pendingIds.length,
    },
  });
}

/**
 * GET /api/risk/:studentId/prediction
 * Machine-learning risk prediction for one student, from their stored
 * attendance, marks, assignments and academic history. Admin or a faculty
 * member who teaches the student's course only.
 */
export async function getRiskPrediction(req, res) {
  const { studentId } = req.params;

  if (!mongoose.isValidObjectId(studentId)) {
    return res.status(400).json({ success: false, message: 'Invalid student id' });
  }

  const student = await Student.findById(studentId).select('courses').lean();

  if (!student) {
    return res.status(404).json({ success: false, message: 'Student not found' });
  }

  if (req.user.role === 'faculty') {
    const teaches = (student.courses || []).some((courseId) =>
      (req.facultyCourseIds || []).some((id) => String(id) === String(courseId))
    );

    if (!teaches) {
      return res
        .status(403)
        .json({ success: false, message: 'This student is not in your courses' });
    }
  }

  try {
    const data = await buildRiskPrediction(studentId);

    if (!data) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    res.json({ success: true, data });
  } catch (error) {
    console.error(`Risk prediction failed: ${error.message}`);

    if (error.code === 'MODEL_UNAVAILABLE') {
      return res.status(503).json({
        success: false,
        message:
          'The risk prediction model is not available. Ask the administrator to train the model with: python ml/train_model.py',
      });
    }

    if (error.code === 'MODEL_TIMEOUT') {
      return res.status(504).json({
        success: false,
        message: 'The risk prediction model took too long to answer. Try again.',
      });
    }

    return res.status(502).json({
      success: false,
      message: 'The risk prediction service could not complete this request. Try again later.',
    });
  }
}

/** POST /api/risk/:studentId/interventions - admin or faculty note. */
export async function createIntervention(req, res) {
  const { area, note, recommendation = '', riskBand = 'medium' } = req.body || {};

  if (!area?.trim() || !note?.trim()) {
    return res.status(400).json({ success: false, message: 'Area and note are required' });
  }

  const student = await Student.findById(req.params.studentId).select('name courses').lean();

  if (!student) {
    return res.status(404).json({ success: false, message: 'Student not found' });
  }

  if (req.user.role === 'faculty') {
    const teaches = student.courses.some((courseId) =>
      (req.facultyCourseIds || []).some((id) => String(id) === String(courseId))
    );

    if (!teaches) {
      return res
        .status(403)
        .json({ success: false, message: 'This student is not in your courses' });
    }
  }

  const intervention = await Intervention.create({
    student: student._id,
    author: req.user._id,
    authorName: req.user.name,
    area: area.trim(),
    note: note.trim(),
    recommendation: recommendation.trim(),
    riskBand: ['low', 'medium', 'high'].includes(riskBand) ? riskBand : 'medium',
  });

  res.status(201).json({ success: true, data: intervention });
}

/** PATCH /api/risk/interventions/:id - mark one resolved. */
export async function resolveIntervention(req, res) {
  const intervention = await Intervention.findById(req.params.id);

  if (!intervention) {
    return res.status(404).json({ success: false, message: 'Note not found' });
  }

  intervention.resolved = !intervention.resolved;
  await intervention.save();

  res.json({ success: true, data: intervention });
}
