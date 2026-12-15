import mongoose from 'mongoose';
import LeaveApplication from '../models/LeaveApplication.js';
import Student from '../models/Student.js';

/**
 * Leave applications for the signed-in student, and the reviewer action.
 * The student id always comes from the token, never from the request.
 */

const LEAVE_TYPES = ['medical', 'personal', 'emergency', 'other'];
const MAX_DOCUMENT_BYTES = 2 * 1024 * 1024;
const ALLOWED_DOCUMENTS = ['application/pdf', 'image/png', 'image/jpeg'];
const MAX_REASON_LENGTH = 1000;

const DAY = 24 * 60 * 60 * 1000;

/** Reads a "YYYY-MM-DD" value as one calendar day, with no time shift. */
function parseDay(value) {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

const isoDay = (date) => new Date(date).toISOString().slice(0, 10);

export const leaveDays = (start, end) => Math.round((end - start) / DAY) + 1;

const summaryOf = (applications) => ({
  total: applications.length,
  pending: applications.filter((row) => row.status === 'pending').length,
  approved: applications.filter((row) => row.status === 'approved').length,
  rejected: applications.filter((row) => row.status === 'rejected').length,
  cancelled: applications.filter((row) => row.status === 'cancelled').length,
});

const shape = (row) => ({
  id: row._id,
  applicationId: row.applicationId,
  leaveType: row.leaveType,
  startDate: row.startDate,
  endDate: row.endDate,
  days: row.days,
  reason: row.reason,
  status: row.status,
  submittedAt: row.createdAt,
  updatedAt: row.updatedAt,
  remarks: row.remarks || '',
  reviewedByName: row.reviewedByName || '',
  reviewedAt: row.reviewedAt || null,
  isSample: Boolean(row.isSample),
  document: row.document?.name
    ? { name: row.document.name, mimeType: row.document.mimeType, size: row.document.size }
    : null,
  timeline: (row.timeline || []).map((item) => ({
    action: item.action,
    by: item.by,
    byName: item.byName,
    at: item.at,
    note: item.note,
  })),
});

/** GET /api/me/leave - the student's own applications and counts. */
export async function myLeaveApplications(req, res) {
  const studentId = req.user.student?._id;

  if (!studentId) {
    return res
      .status(403)
      .json({ success: false, message: 'This account is not linked to a student record' });
  }

  const applications = await LeaveApplication.find({ student: studentId })
    .select('-document.data')
    .sort({ createdAt: -1 })
    .lean();

  res.json({
    success: true,
    data: {
      summary: summaryOf(applications),
      applications: applications.map(shape),
    },
  });
}

/** POST /api/me/leave - submit a new request. It always starts as pending. */
export async function createLeaveApplication(req, res) {
  const studentId = req.user.student?._id;

  if (!studentId) {
    return res
      .status(403)
      .json({ success: false, message: 'This account is not linked to a student record' });
  }

  const body = req.body || {};
  const leaveType = String(body.leaveType || '').trim().toLowerCase();
  const reason = String(body.reason || '').trim();
  const startDate = parseDay(body.startDate);
  const endDate = parseDay(body.endDate);

  if (!LEAVE_TYPES.includes(leaveType)) {
    return res
      .status(400)
      .json({ success: false, message: 'Choose a leave type: medical, personal, emergency or other' });
  }

  if (!startDate || !endDate) {
    return res.status(400).json({ success: false, message: 'Give a valid start date and end date' });
  }

  if (endDate < startDate) {
    return res
      .status(400)
      .json({ success: false, message: 'The end date cannot be before the start date' });
  }

  const days = leaveDays(startDate, endDate);

  if (days > 60) {
    return res
      .status(400)
      .json({ success: false, message: 'One application can cover at most 60 days' });
  }

  const today = new Date();
  const todayStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));

  if (startDate < todayStart - 30 * DAY) {
    return res
      .status(400)
      .json({ success: false, message: 'The start date cannot be more than 30 days in the past' });
  }

  if (startDate > todayStart + 180 * DAY) {
    return res
      .status(400)
      .json({ success: false, message: 'The start date cannot be more than 180 days ahead' });
  }

  if (reason.length < 10) {
    return res
      .status(400)
      .json({ success: false, message: 'Write at least 10 characters to explain the leave' });
  }

  if (reason.length > MAX_REASON_LENGTH) {
    return res
      .status(400)
      .json({ success: false, message: `The reason must be ${MAX_REASON_LENGTH} characters or fewer` });
  }

  // No second request for dates that a pending or approved request already covers.
  const overlap = await LeaveApplication.findOne({
    student: studentId,
    status: { $in: ['pending', 'approved'] },
    startDate: { $lte: endDate },
    endDate: { $gte: startDate },
  }).select('applicationId');

  if (overlap) {
    return res.status(409).json({
      success: false,
      message: `These dates overlap application ${overlap.applicationId}`,
    });
  }

  let document;
  if (body.document) {
    const name = String(body.document.name || '').trim().slice(0, 120);
    const mimeType = String(body.document.mimeType || '').trim().toLowerCase();
    const data = typeof body.document.data === 'string' ? body.document.data : '';

    if (!name || !data) {
      return res.status(400).json({ success: false, message: 'The uploaded file is empty' });
    }

    if (!ALLOWED_DOCUMENTS.includes(mimeType)) {
      return res
        .status(400)
        .json({ success: false, message: 'Attach a PDF, PNG or JPEG file' });
    }

    const buffer = Buffer.from(data, 'base64');

    if (buffer.length === 0) {
      return res.status(400).json({ success: false, message: 'The uploaded file is empty' });
    }

    if (buffer.length > MAX_DOCUMENT_BYTES) {
      return res
        .status(413)
        .json({ success: false, message: 'The file must be 2 MB or smaller' });
    }

    document = { name, mimeType, size: buffer.length, data: buffer };
  }

  const student = await Student.findById(studentId).select('name').lean();
  const _id = new mongoose.Types.ObjectId();
  const applicationId = `LV-${String(new Date().getFullYear()).slice(-2)}-${String(_id)
    .slice(-6)
    .toUpperCase()}`;

  const application = await LeaveApplication.create({
    _id,
    student: studentId,
    applicationId,
    leaveType,
    startDate,
    endDate,
    days,
    reason,
    document,
    status: 'pending',
    timeline: [
      {
        action: 'submitted',
        by: 'student',
        byName: student?.name || 'Student',
        at: new Date(),
        note: `Application submitted for ${days} day${days === 1 ? '' : 's'}.`,
      },
    ],
  });

  const saved = application.toObject();

  res.status(201).json({
    success: true,
    message: `Application ${applicationId} submitted. It is now pending review.`,
    data: shape(saved),
  });
}

/** PATCH /api/me/leave/:id/cancel - the student cancels their own pending request. */
export async function cancelLeaveApplication(req, res) {
  const studentId = req.user.student?._id;

  if (!studentId) {
    return res
      .status(403)
      .json({ success: false, message: 'This account is not linked to a student record' });
  }

  const application = await LeaveApplication.findOne({
    _id: req.params.id,
    student: studentId,
  });

  if (!application) {
    return res.status(404).json({ success: false, message: 'Leave application not found' });
  }

  if (application.status !== 'pending') {
    return res.status(409).json({
      success: false,
      message: `This application is already ${application.status}. Only a pending application can be cancelled.`,
    });
  }

  const student = await Student.findById(studentId).select('name').lean();

  application.status = 'cancelled';
  application.timeline.push({
    action: 'cancelled',
    by: 'student',
    byName: student?.name || 'Student',
    at: new Date(),
    note: 'Cancelled by the student.',
  });
  await application.save();

  const saved = application.toObject();
  delete saved.document;

  res.json({
    success: true,
    message: `Application ${application.applicationId} cancelled.`,
    data: shape(saved),
  });
}

/** GET /api/me/leave/:id/document - the student downloads their own attachment. */
export async function downloadLeaveDocument(req, res) {
  const studentId = req.user.student?._id;

  if (!studentId) {
    return res
      .status(403)
      .json({ success: false, message: 'This account is not linked to a student record' });
  }

  const application = await LeaveApplication.findOne({
    _id: req.params.id,
    student: studentId,
  }).select('+document.data');

  if (!application?.document?.data) {
    return res.status(404).json({ success: false, message: 'This application has no document' });
  }

  res.setHeader('Content-Type', application.document.mimeType || 'application/octet-stream');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${String(application.document.name || 'leave-document').replace(/"/g, '')}"`
  );
  res.send(application.document.data);
}

/**
 * PATCH /api/leave/:id
 * The reviewer path for the academic office. Admin only. It is the only way a
 * request becomes approved or rejected, so no approval happens on its own.
 */
export async function reviewLeaveApplication(req, res) {
  const { status, remarks } = req.body || {};

  if (!['approved', 'rejected'].includes(status)) {
    return res
      .status(400)
      .json({ success: false, message: 'Set the status to approved or rejected' });
  }

  const note = String(remarks || '').trim().slice(0, 1000);

  if (status === 'rejected' && note.length < 5) {
    return res
      .status(400)
      .json({ success: false, message: 'Give a remark when you reject an application' });
  }

  const application = await LeaveApplication.findById(req.params.id);

  if (!application) {
    return res.status(404).json({ success: false, message: 'Leave application not found' });
  }

  if (application.status !== 'pending') {
    return res.status(409).json({
      success: false,
      message: `This application is already ${application.status}`,
    });
  }

  application.status = status;
  application.remarks = note;
  application.reviewedBy = req.user._id;
  application.reviewedByName = req.user.name;
  application.reviewedAt = new Date();
  application.timeline.push({
    action: status,
    by: 'reviewer',
    byName: req.user.name,
    at: new Date(),
    note: note || 'No remark added.',
  });

  await application.save();

  const saved = application.toObject();
  delete saved.document;

  res.json({
    success: true,
    message: `Application ${application.applicationId} ${status}.`,
    data: shape(saved),
  });
}

export { isoDay };
