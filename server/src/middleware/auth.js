import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Faculty from '../models/Faculty.js';
import Course from '../models/Course.js';
import { env } from '../config/env.js';

/** Signs a short-lived session token. The role is re-read from the database. */
export function signToken(user) {
  return jwt.sign({ sub: String(user._id) }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

/**
 * Verifies the bearer token, reloads the account and attaches the person
 * to the request. A disabled account loses access immediately.
 */
export async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ success: false, message: 'Please sign in to continue' });
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(payload.sub)
    .populate('student', 'name rollNumber courses mentor')
    .lean();

    if (!user || user.status !== 'active') {
      return res.status(401).json({ success: false, message: 'This account is not active' });
    }

    req.user = { ...user, _id: user._id };

    if (user.role === 'faculty') {
      req.faculty = user.faculty ? await Faculty.findById(user.faculty).lean() : null;
      // A faculty member may only touch the courses that name them.
      const courses = req.faculty
        ? await Course.find({ faculty: req.faculty.name }).select('_id').lean()
        : [];
      req.facultyCourseIds = courses.map((course) => course._id);
    }

    next();
  } catch {
    return res.status(401).json({ success: false, message: 'Your session has expired. Sign in again.' });
  }
}

/** Route guard by role. Always used together with authenticate. */
export const authorize =
  (...roles) =>
  (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Please sign in to continue' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Your role does not allow this action',
      });
    }

    next();
  };

/** True when the signed-in student owns this student record. */
export function isOwnStudent(req, studentId) {
  return (
    req.user?.role === 'student' &&
    req.user.student &&
    String(req.user.student._id || req.user.student) === String(studentId)
  );
}

/** True when a faculty member teaches this course. */
export function facultyTeaches(req, courseId) {
  if (req.user?.role === 'admin') return true;
  if (req.user?.role !== 'faculty') return false;
  return (req.facultyCourseIds || []).some((id) => String(id) === String(courseId));
}
