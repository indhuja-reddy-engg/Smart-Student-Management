import jwt from 'jsonwebtoken';
import CalendarLink from '../models/CalendarLink.js';
import { env } from '../config/env.js';
import {
  authorizationUrl,
  calendarStatus,
  exchangeCode,
  isConfigured,
  syncToCalendar,
} from '../services/googleCalendar.service.js';

const studentIdOf = (req) => req.user.student?._id;

/** GET /api/calendar */
export async function getStatus(req, res) {
  res.json({ success: true, data: await calendarStatus(req.user._id) });
}

/** GET /api/calendar/auth-url */
export async function getAuthUrl(req, res) {
  if (!isConfigured) {
    return res.status(503).json({
      success: false,
      message:
        'Google Calendar is not configured. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REDIRECT_URI on the server.',
    });
  }

  res.json({ success: true, data: { url: authorizationUrl(req.user._id) } });
}

/**
 * GET /api/calendar/callback
 * Google redirects the browser here, so this route has no bearer token.
 * The signed state tells us which account started the flow.
 */
export async function callback(req, res) {
  const { code, state, error } = req.query;
  const redirect = (status) =>
    res.redirect(`${env.clientUrl}/portal/planner?calendar=${status}`);

  if (error) return redirect('denied');
  if (!code || !state) return redirect('failed');

  try {
    const payload = jwt.verify(String(state), env.jwtSecret);

    if (payload.purpose !== 'gcal') return redirect('failed');

    const tokens = await exchangeCode(String(code));

    if (!tokens.refresh_token) {
      // Google only sends a refresh token on the first consent.
      const existing = await CalendarLink.findOne({ user: payload.sub });
      if (!existing) return redirect('failed');
    }

    const link =
      (await CalendarLink.findOne({ user: payload.sub })) ||
      new CalendarLink({ user: payload.sub });

    if (tokens.refresh_token) link.refreshToken = tokens.refresh_token;
    link.accessToken = tokens.access_token;
    link.expiryDate = Date.now() + (tokens.expires_in || 3600) * 1000;
    await link.save();

    return redirect('connected');
  } catch (error_) {
    console.warn(`Calendar callback failed: ${error_.message}`);
    return redirect('failed');
  }
}

/** POST /api/calendar/sync */
export async function sync(req, res) {
  const studentId = studentIdOf(req);

  if (!studentId) {
    return res
      .status(403)
      .json({ success: false, message: 'Only students can sync a study calendar' });
  }

  if (!isConfigured) {
    return res.status(503).json({ success: false, message: 'Google Calendar is not configured' });
  }

  try {
    const result = await syncToCalendar(req.user._id, studentId);
    res.json({ success: true, data: result });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
}

/** DELETE /api/calendar - removes the stored tokens. */
export async function disconnect(req, res) {
  await CalendarLink.deleteOne({ user: req.user._id });
  res.json({ success: true, message: 'Calendar disconnected' });
}
