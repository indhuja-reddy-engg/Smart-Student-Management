import Notification from '../models/Notification.js';
import User from '../models/User.js';
import Student from '../models/Student.js';

/**
 * Notifications are written once, per user, when something happens.
 * They are stored, so the unread count is a single cheap query.
 */
export async function notifyUsers(userIds, payload) {
  const unique = [...new Set(userIds.map(String))];
  if (unique.length === 0) return 0;

  const documents = unique.map((user) => ({ user, ...payload }));
  await Notification.insertMany(documents);
  return documents.length;
}

/** Every student user enrolled in this course. */
export async function notifyCourseStudents(courseId, payload) {
  const students = await Student.find({ courses: courseId }).select('_id').lean();
  if (students.length === 0) return 0;

  const users = await User.find({
    role: 'student',
    student: { $in: students.map((student) => student._id) },
  })
    .select('_id')
    .lean();

  return notifyUsers(
    users.map((user) => user._id),
    payload
  );
}

/** All administrators, used for risk and system alerts. */
export async function notifyAdmins(payload) {
  const admins = await User.find({ role: 'admin', status: 'active' }).select('_id').lean();
  return notifyUsers(
    admins.map((admin) => admin._id),
    payload
  );
}
