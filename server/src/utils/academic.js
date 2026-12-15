/**
 * Academic rules in one place. The API and the seed script use these,
 * so a change to a threshold reaches every screen.
 */
/** The campus timezone. Keeps day and week grouping on the local calendar. */
export const ACADEMIC_TIMEZONE = 'Asia/Kolkata';

/**
 * The academic year that contains this date. The campus year starts in July.
 * Format: "2026-27".
 */
export function currentAcademicYear(date = new Date()) {
  const year = date.getFullYear();
  const start = date.getMonth() >= 6 ? year : year - 1;
  return `${start}-${String(start + 1).slice(-2)}`;
}

export const ATTENDANCE_THRESHOLD = 75;
export const SCORE_THRESHOLD = 50;

/** A record counts as attended when the student was present or late. */
export const attended = (status) => status === 'present' || status === 'late';

export const percentage = (part, whole) =>
  whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0;

/** Simple average of a list of numbers, rounded to one decimal. */
export const average = (values) => {
  const list = values.filter((value) => Number.isFinite(value));
  if (list.length === 0) return 0;
  return Math.round((list.reduce((sum, value) => sum + value, 0) / list.length) * 10) / 10;
};

/**
 * Risk level from the two signals we store: attendance and score.
 * Critical means the student is below both thresholds.
 */
export function riskLevel(attendancePct, averageScore) {
  const lowAttendance = attendancePct < ATTENDANCE_THRESHOLD;
  const lowScore = averageScore < SCORE_THRESHOLD;

  if (lowAttendance && lowScore) return 'critical';
  if (lowAttendance || lowScore) return 'at risk';
  return 'healthy';
}

/** Score bands used by the performance charts and the reports page. */
export const scoreBands = [
  { label: 'Below 50', min: 0, max: 50 },
  { label: '50–59', min: 50, max: 60 },
  { label: '60–69', min: 60, max: 70 },
  { label: '70–79', min: 70, max: 80 },
  { label: '80–89', min: 80, max: 90 },
  { label: '90+', min: 90, max: 101 },
];
