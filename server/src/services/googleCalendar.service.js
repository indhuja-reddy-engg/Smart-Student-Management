import jwt from 'jsonwebtoken';
import CalendarLink from '../models/CalendarLink.js';
import StudyPlan from '../models/StudyPlan.js';
import Assignment from '../models/Assignment.js';
import Submission from '../models/Submission.js';
import AcademicEvent from '../models/AcademicEvent.js';
import Student from '../models/Student.js';
import { env, integrations } from '../config/env.js';
import { isoDay, weekStartOf } from './planner.service.js';

const SCOPES = ['https://www.googleapis.com/auth/calendar.events'];
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const CALENDAR_API = 'https://www.googleapis.com/calendar/v3';

export const isConfigured = integrations.googleCalendar;

/** OAuth consent URL. The state is a short-lived signed token, not the user id. */
export function authorizationUrl(userId) {
  const state = jwt.sign({ sub: String(userId), purpose: 'gcal' }, env.jwtSecret, {
    expiresIn: '10m',
  });

  const params = new URLSearchParams({
    client_id: env.google.clientId,
    redirect_uri: env.google.redirectUri,
    response_type: 'code',
    scope: SCOPES.join(' '),
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state,
  });

  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

/** Exchanges the one-time code for tokens. */
export async function exchangeCode(code) {
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env.google.clientId,
      client_secret: env.google.clientSecret,
      redirect_uri: env.google.redirectUri,
      grant_type: 'authorization_code',
    }),
  });

  if (!response.ok) {
    throw new Error(`Google rejected the authorization code (${response.status})`);
  }

  return response.json();
}

/** Returns a valid access token, refreshing it when it has expired. */
async function accessToken(link) {
  if (link.accessToken && link.expiryDate && link.expiryDate > Date.now() + 60000) {
    return link.accessToken;
  }

  if (!link.refreshToken) {
    throw new Error('The Google connection has no refresh token. Connect it again.');
  }

  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.google.clientId,
      client_secret: env.google.clientSecret,
      refresh_token: link.refreshToken,
      grant_type: 'refresh_token',
    }),
  });

  if (!response.ok) {
    throw new Error('Google access expired. Connect your calendar again.');
  }

  const tokens = await response.json();
  link.accessToken = tokens.access_token;
  link.expiryDate = Date.now() + (tokens.expires_in || 3600) * 1000;
  await link.save();

  return link.accessToken;
}

const hhmm = (hour) => `${String(hour).padStart(2, '0')}:00:00`;

/**
 * Collects the events this student wants in their calendar: approved study
 * sessions, open assignment deadlines and upcoming examinations.
 */
async function buildEvents(studentId) {
  const [student, plan, assignments, submissions, exams] = await Promise.all([
    Student.findById(studentId).select('courses').lean(),
    StudyPlan.findOne({ student: studentId, weekStart: weekStartOf(new Date()) }).lean(),
    Assignment.find({}).populate('course', 'code title').lean(),
    Submission.find({ student: studentId }).select('assignment').lean(),
    AcademicEvent.find({ kind: 'exam', date: { $gte: new Date() } }).lean(),
  ]);

  if (!student) return [];

  const enrolled = new Set(student.courses.map(String));
  const submitted = new Set(submissions.map((row) => String(row.assignment)));
  const events = [];

  if (plan?.approved) {
    plan.sessions.forEach((session) => {
      events.push({
        fingerprint: `study:${plan._id}:${session._id}`,
        summary: `Study: ${session.title}`,
        description: session.reason || 'From your Smart Study Planner',
        start: { dateTime: `${session.date}T${hhmm(session.start)}`, timeZone: 'Asia/Kolkata' },
        end: {
          dateTime: `${session.date}T${hhmm(session.start + Math.ceil(session.minutes / 60))}`,
          timeZone: 'Asia/Kolkata',
        },
      });
    });
  }

  assignments
    .filter(
      (assignment) =>
        enrolled.has(String(assignment.course?._id)) && !submitted.has(String(assignment._id))
    )
    .forEach((assignment) => {
      const day = isoDay(assignment.dueDate);
      events.push({
        fingerprint: `assignment:${assignment._id}`,
        summary: `Due: ${assignment.title}`,
        description: `${assignment.course?.code || ''} assignment deadline`,
        start: { dateTime: `${day}T18:00:00`, timeZone: 'Asia/Kolkata' },
        end: { dateTime: `${day}T18:30:00`, timeZone: 'Asia/Kolkata' },
      });
    });

  exams.forEach((exam) => {
    const day = isoDay(exam.date);
    events.push({
      fingerprint: `exam:${exam._id}`,
      summary: `Exam: ${exam.title}`,
      description: exam.venue || 'Examination',
      start: { dateTime: `${day}T09:00:00`, timeZone: 'Asia/Kolkata' },
      end: { dateTime: `${day}T11:00:00`, timeZone: 'Asia/Kolkata' },
    });
  });

  return events;
}

/**
 * Pushes every event that is not already in the calendar.
 * The stored fingerprint list is what stops duplicates.
 */
export async function syncToCalendar(userId, studentId) {
  const link = await CalendarLink.findOne({ user: userId }).select('+refreshToken +accessToken');

  if (!link) {
    throw new Error('Google Calendar is not connected');
  }

  const token = await accessToken(link);
  const events = await buildEvents(studentId);
  const seen = new Set(link.synced.map((row) => row.fingerprint));

  let created = 0;
  let skipped = 0;

  for (const event of events) {
    if (seen.has(event.fingerprint)) {
      skipped += 1;
      continue;
    }

    const response = await fetch(
      `${CALENDAR_API}/calendars/${encodeURIComponent(link.calendarId)}/events`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          summary: event.summary,
          description: event.description,
          start: event.start,
          end: event.end,
          reminders: { useDefault: true },
        }),
      }
    );

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Google Calendar refused an event (${response.status}): ${body.slice(0, 120)}`);
    }

    const created_event = await response.json();
    link.synced.push({ fingerprint: event.fingerprint, eventId: created_event.id });
    created += 1;
  }

  link.lastSyncedAt = new Date();
  await link.save();

  return { created, skipped, total: events.length };
}

/** Connection state for the interface. Never returns a token. */
export async function calendarStatus(userId) {
  const link = await CalendarLink.findOne({ user: userId })
    .select('calendarId lastSyncedAt synced updatedAt')
    .lean();

  return {
    configured: isConfigured,
    connected: Boolean(link),
    calendarId: link?.calendarId,
    lastSyncedAt: link?.lastSyncedAt || null,
    syncedEvents: link?.synced?.length || 0,
    connectedAt: link?.createdAt || null,
  };
}
