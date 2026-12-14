import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { signToken } from '../middleware/auth.js';

/** Shapes the account for the browser. No hash, no internals. */
export async function publicUser(user) {
  const base = {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    studyPreferences: user.studyPreferences,
  };

  if (user.role === 'student' && user.student) {
    const student = user.student;
    base.student = {
      id: student._id,
      name: student.name,
      rollNumber: student.rollNumber,
    };
  }

  if (user.role === 'faculty' && user.faculty) {
    base.faculty = user.faculty;
  }

  return base;
}

/**
 * POST /api/auth/login
 * One generic message for a wrong email and a wrong password, so the API
 * does not reveal which accounts exist.
 */
export async function login(req, res) {
  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Email and password are required' });
  }

  const user = await User.findOne({ email: String(email).trim().toLowerCase() })
    .select('+passwordHash')
    .populate('student', 'name rollNumber')
    .populate('faculty', 'name employeeId department designation');

  const valid = user ? await bcrypt.compare(String(password), user.passwordHash) : false;

  if (!valid || user.status !== 'active') {
    return res.status(401).json({ success: false, message: 'Email or password is not correct' });
  }

  user.lastLoginAt = new Date();
  await user.save();

  res.json({
    success: true,
    data: { token: signToken(user), user: await publicUser(user) },
  });
}

/** GET /api/auth/me */
export async function me(req, res) {
  const user = await User.findById(req.user._id)
    .populate('student', 'name rollNumber')
    .populate('faculty', 'name employeeId department designation');

  res.json({ success: true, data: { user: await publicUser(user) } });
}

/** PATCH /api/auth/me/study-preferences */
export async function updateStudyPreferences(req, res) {
  const { startHour, endHour, sessionMinutes, maxSessionsPerDay } = req.body || {};

  const user = await User.findById(req.user._id);
  const prefs = user.studyPreferences || {};

  const next = {
    startHour: Number(startHour ?? prefs.startHour ?? 17),
    endHour: Number(endHour ?? prefs.endHour ?? 21),
    sessionMinutes: Number(sessionMinutes ?? prefs.sessionMinutes ?? 45),
    maxSessionsPerDay: Number(maxSessionsPerDay ?? prefs.maxSessionsPerDay ?? 2),
  };

  if (next.startHour < 5 || next.startHour > 22 || next.endHour > 23) {
    return res.status(400).json({ success: false, message: 'Study hours must be between 05:00 and 23:00' });
  }

  if (next.endHour <= next.startHour) {
    return res.status(400).json({ success: false, message: 'The end hour must be after the start hour' });
  }

  user.studyPreferences = next;
  await user.save();

  res.json({ success: true, data: next });
}
