import mongoose from 'mongoose';

/**
 * Google Calendar connection for one user.
 * The refresh token stays on the server and is never sent to the browser.
 */
const calendarLinkSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    provider: { type: String, default: 'google' },
    refreshToken: { type: String, select: false },
    accessToken: { type: String, select: false },
    expiryDate: { type: Number },
    calendarId: { type: String, default: 'primary' },
    lastSyncedAt: { type: Date },
    // Fingerprints of events already pushed, so a sync never adds a duplicate.
    synced: [{ fingerprint: String, eventId: String }],
  },
  { timestamps: true }
);

export default mongoose.model('CalendarLink', calendarLinkSchema);
