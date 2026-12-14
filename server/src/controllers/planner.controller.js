import StudyPlan from '../models/StudyPlan.js';
import { buildTasks, scheduleSessions, weekStartOf, isoDay } from '../services/planner.service.js';

const studentIdOf = (req) => req.user.student?._id;

/** GET /api/planner - the current week's plan for the signed-in student. */
export async function getPlan(req, res) {
  const studentId = studentIdOf(req);

  if (!studentId) {
    return res.status(403).json({ success: false, message: 'The planner is for students only' });
  }

  const weekStart = req.query.weekStart || weekStartOf(new Date());
  const plan = await StudyPlan.findOne({ student: studentId, weekStart }).lean();

  res.json({
    success: true,
    data: plan
      ? {
          id: plan._id,
          weekStart: plan.weekStart,
          approved: plan.approved,
          generatedBy: plan.generatedBy,
          sessions: plan.sessions.map((session) => ({
            id: session._id,
            date: session.date,
            start: session.start,
            minutes: session.minutes,
            course: session.course,
            courseCode: session.courseCode,
            title: session.title,
            reason: session.reason,
            done: session.done,
          })),
          generatedAt: plan.createdAt,
        }
      : null,
    meta: { weekStart },
  });
}

/**
 * POST /api/planner/generate
 * Builds a draft from the student's own marks, deadlines and exams.
 * It never overlaps: the scheduler places sessions one after another.
 */
export async function generatePlan(req, res) {
  const studentId = studentIdOf(req);

  if (!studentId) {
    return res.status(403).json({ success: false, message: 'The planner is for students only' });
  }

  const { tasks } = await buildTasks(studentId);
  const weekStart = weekStartOf(new Date());

  const sessions = scheduleSessions({
    tasks,
    preferences: req.user.studyPreferences,
    fromDate: new Date(`${isoDay(new Date())}T00:00:00`),
  });

  if (sessions.length === 0) {
    return res.json({
      success: true,
      data: null,
      message: 'Nothing needs planning right now: no pending work, low scores or exams.',
    });
  }

  const plan = await StudyPlan.findOneAndUpdate(
    { student: studentId, weekStart },
    { student: studentId, weekStart, approved: false, generatedBy: 'rules', sessions },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  res.status(201).json({
    success: true,
    data: {
      id: plan._id,
      weekStart: plan.weekStart,
      approved: plan.approved,
      sessions: plan.sessions.map((session) => ({
        id: session._id,
        date: session.date,
        start: session.start,
        minutes: session.minutes,
        course: session.course,
        courseCode: session.courseCode,
        title: session.title,
        reason: session.reason,
        done: session.done,
      })),
    },
  });
}

/** PATCH /api/planner/approve */
export async function approvePlan(req, res) {
  const studentId = studentIdOf(req);
  const weekStart = req.body?.weekStart || weekStartOf(new Date());

  const plan = await StudyPlan.findOneAndUpdate(
    { student: studentId, weekStart },
    { approved: Boolean(req.body?.approved ?? true) },
    { new: true }
  );

  if (!plan) {
    return res.status(404).json({ success: false, message: 'No plan for this week' });
  }

  res.json({ success: true, data: { weekStart: plan.weekStart, approved: plan.approved } });
}

/** PATCH /api/planner/sessions/:sessionId - move, resize or tick a session. */
export async function updateSession(req, res) {
  const studentId = studentIdOf(req);
  const plan = await StudyPlan.findOne({ student: studentId, 'sessions._id': req.params.sessionId });

  if (!plan) {
    return res.status(404).json({ success: false, message: 'Study session not found' });
  }

  const session = plan.sessions.id(req.params.sessionId);
  const { start, minutes, title, done } = req.body || {};

  const nextStart = start !== undefined ? Number(start) : session.start;
  const nextMinutes = minutes !== undefined ? Number(minutes) : session.minutes;

  if (!Number.isFinite(nextStart) || nextStart < 5 || nextStart > 22) {
    return res.status(400).json({ success: false, message: 'Start hour must be between 05 and 22' });
  }

  if (!Number.isFinite(nextMinutes) || nextMinutes < 15 || nextMinutes > 180) {
    return res
      .status(400)
      .json({ success: false, message: 'Session length must be between 15 and 180 minutes' });
  }

  // Refuse an edit that would overlap another session on the same day.
  const overlap = plan.sessions.some((other) => {
    if (String(other._id) === String(session._id)) return false;
    if (other.date !== session.date) return false;
    return nextStart * 60 < other.start * 60 + other.minutes && nextStart * 60 + nextMinutes > other.start * 60;
  });

  if (overlap) {
    return res
      .status(409)
      .json({ success: false, message: 'That time overlaps another study session' });
  }

  session.start = nextStart;
  session.minutes = nextMinutes;
  if (title !== undefined) session.title = String(title).trim();
  if (done !== undefined) session.done = Boolean(done);

  await plan.save();

  res.json({
    success: true,
    data: {
      id: session._id,
      date: session.date,
      start: session.start,
      minutes: session.minutes,
      title: session.title,
      done: session.done,
    },
  });
}

/** DELETE /api/planner/sessions/:sessionId */
export async function deleteSession(req, res) {
  const studentId = studentIdOf(req);
  const plan = await StudyPlan.findOne({ student: studentId, 'sessions._id': req.params.sessionId });

  if (!plan) {
    return res.status(404).json({ success: false, message: 'Study session not found' });
  }

  plan.sessions.pull({ _id: req.params.sessionId });
  await plan.save();

  res.json({ success: true, message: 'Session removed' });
}
