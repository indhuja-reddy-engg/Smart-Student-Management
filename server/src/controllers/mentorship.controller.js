import mongoose from 'mongoose';
import Student from '../models/Student.js';
import Intervention from '../models/Intervention.js';
import MentorshipRequest from '../models/MentorshipRequest.js';

export async function listMyMentees(req, res) {
  if (!req.faculty) {
    return res.status(404).json({
      success: false,
      message: 'Faculty profile not found',
    });
  }

  const students = await Student.find({
    mentor: req.faculty._id,
    status: { $nin: ['graduated', 'inactive'] },
  })
    .select('name rollNumber email semester section department status')
    .sort({ name: 1 })
    .lean();

  return res.json({
    success: true,
    count: students.length,
    data: students.map((student) => ({
      id: student._id,
      name: student.name,
      rollNumber: student.rollNumber,
      email: student.email,
      semester: student.semester,
      section: student.section,
      department: student.department,
      status: student.status,
    })),
  });
}

export async function getMyMentor(req, res) {
  const studentId = req.user.student?._id || req.user.student;

  if (!studentId) {
    return res.status(404).json({
      success: false,
      message: 'Student account is not linked to a student profile',
    });
  }

  const student = await Student.findById(studentId)
    .populate(
      'mentor',
      'name email designation employeeId department office phone'
    )
    .select('name rollNumber mentor')
    .lean();

  if (!student) {
    return res.status(404).json({
      success: false,
      message: 'Student profile not found',
    });
  }

  return res.json({
    success: true,
    data: {
      student: {
        id: student._id,
        name: student.name,
        rollNumber: student.rollNumber,
      },
      mentor: student.mentor
        ? {
            id: student.mentor._id,
            name: student.mentor.name,
            email: student.mentor.email,
            phone: student.mentor.phone,
            designation: student.mentor.designation,
            employeeId: student.mentor.employeeId,
            department: student.mentor.department,
            office: student.mentor.office,
          }
        : null,
    },
  });
}

export async function addMenteeNote(req, res) {
  const { studentId } = req.params;
  const {
    area,
    note,
    recommendation = '',
    riskBand = 'medium',
  } = req.body || {};

  if (!mongoose.isValidObjectId(studentId)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid student ID',
    });
  }

  if (!area?.trim() || !note?.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Area and note are required',
    });
  }

  if (!['low', 'medium', 'high'].includes(riskBand)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid risk band',
    });
  }

  if (!req.faculty) {
    return res.status(404).json({
      success: false,
      message: 'Faculty profile not found',
    });
  }

  const student = await Student.findOne({
    _id: studentId,
    mentor: req.faculty._id,
  });

  if (!student) {
    return res.status(403).json({
      success: false,
      message: 'You can only add notes for your assigned mentees',
    });
  }

  const intervention = await Intervention.create({
    student: student._id,
    author: req.user._id,
    authorName: req.user.name,
    area: area.trim(),
    note: note.trim(),
    recommendation: recommendation.trim(),
    riskBand,
    resolved: false,
  });

  return res.status(201).json({
    success: true,
    message: 'Mentor follow-up note added successfully',
    data: intervention,
  });
}

export async function resolveMenteeNote(req, res) {
  const { noteId } = req.params;

  if (!mongoose.isValidObjectId(noteId)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid note ID',
    });
  }

  if (!req.faculty) {
    return res.status(404).json({
      success: false,
      message: 'Faculty profile not found',
    });
  }

  const intervention = await Intervention.findById(noteId);

  if (!intervention) {
    return res.status(404).json({
      success: false,
      message: 'Follow-up note not found',
    });
  }

  const assignedStudent = await Student.findOne({
    _id: intervention.student,
    mentor: req.faculty._id,
  }).select('_id');

  if (!assignedStudent) {
    return res.status(403).json({
      success: false,
      message: 'You cannot update notes for another faculty member’s mentee',
    });
  }

  intervention.resolved = true;
  await intervention.save();

  return res.json({
    success: true,
    message: 'Follow-up note marked as resolved',
    data: intervention,
  });
}

export async function createMeetingRequest(req, res) {
  const studentId = req.user.student?._id || req.user.student;
  const { message, preferredDate } = req.body || {};

  if (!studentId) {
    return res.status(404).json({
      success: false,
      message: 'Student account is not linked to a profile',
    });
  }

  if (!message?.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Please enter a meeting message',
    });
  }

  let meetingDate = null;

  if (preferredDate) {
    meetingDate = new Date(preferredDate);

    if (Number.isNaN(meetingDate.getTime()) || meetingDate <= new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Preferred meeting date must be in the future',
      });
    }
  }

  const student = await Student.findById(studentId);

  if (!student || !student.mentor) {
    return res.status(400).json({
      success: false,
      message: 'You do not have an assigned mentor yet',
    });
  }

  const existingRequest = await MentorshipRequest.findOne({
    student: student._id,
    status: 'pending',
  });

  if (existingRequest) {
    return res.status(409).json({
      success: false,
      message: 'You already have a pending meeting request',
    });
  }

  const request = await MentorshipRequest.create({
    student: student._id,
    mentor: student.mentor,
    message: message.trim(),
    preferredDate: meetingDate,
  });

  return res.status(201).json({
    success: true,
    message: 'Meeting request submitted successfully',
    data: request,
  });
}

export async function listMeetingRequests(req, res) {
  const filter = {};

  if (req.user.role === 'faculty') {
    if (!req.faculty) {
      return res.status(404).json({
        success: false,
        message: 'Faculty profile not found',
      });
    }

    filter.mentor = req.faculty._id;
  }

  const requests = await MentorshipRequest.find(filter)
    .populate('student', 'name rollNumber email semester section')
    .populate('mentor', 'name email designation')
    .sort({ createdAt: -1 })
    .lean();

  return res.json({
    success: true,
    count: requests.length,
    data: requests,
  });
}

export async function updateMeetingRequest(req, res) {
  const { requestId } = req.params;
  const { status, responseNote = '' } = req.body || {};

  if (!mongoose.isValidObjectId(requestId)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid meeting request ID',
    });
  }

  const allowedStatuses = ['accepted', 'rejected', 'completed'];

  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({
      success: false,
      message: 'Status must be accepted, rejected or completed',
    });
  }

  const request = await MentorshipRequest.findById(requestId);

  if (!request) {
    return res.status(404).json({
      success: false,
      message: 'Meeting request not found',
    });
  }

  if (
    req.user.role === 'faculty' &&
    (!req.faculty || String(request.mentor) !== String(req.faculty._id))
  ) {
    return res.status(403).json({
      success: false,
      message: 'You cannot manage another faculty member’s requests',
    });
  }

  if (request.status !== 'pending' && status !== 'completed') {
    return res.status(400).json({
      success: false,
      message: 'Only pending requests can be accepted or rejected',
    });
  }

  request.status = status;
  request.responseNote = String(responseNote).trim();

  await request.save();

  return res.json({
    success: true,
    message: `Meeting request ${status} successfully`,
    data: request,
  });
}

export async function listMyMeetingRequests(req, res) {
  const studentId = req.user.student?._id || req.user.student;

  if (!studentId) {
    return res.status(404).json({
      success: false,
      message: 'Student profile not found',
    });
  }

  const requests = await MentorshipRequest.find({ student: studentId })
    .populate('mentor', 'name email designation')
    .sort({ createdAt: -1 })
    .lean();

  return res.json({
    success: true,
    count: requests.length,
    data: requests,
  });
}
