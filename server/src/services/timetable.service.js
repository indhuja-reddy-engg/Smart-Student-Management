/**
 * Weekly timetable defaults and the sample class plan.
 * The seed script and the one-time sample loader use this file, so both
 * produce the same document. A future admin timetable screen can save the
 * same shape without any change to the student page.
 */

/** Teaching periods of the department day. */
export const PERIODS = [
  { index: 1, start: '09:00', end: '09:55' },
  { index: 2, start: '10:00', end: '10:55' },
  { index: 3, start: '11:10', end: '12:05' },
  { index: 4, start: '12:10', end: '13:05' },
  { index: 5, start: '14:00', end: '14:55' },
  { index: 6, start: '15:00', end: '15:55' },
];

/** Breaks that sit between the teaching periods. */
export const BREAKS = [
  { label: 'Short break', start: '10:55', end: '11:10' },
  { label: 'Lunch', start: '13:05', end: '14:00' },
];

/** Rooms used by the sample plan, per course code. */
const ROOMS = {
  CS301: 'A-204',
  CS302: 'A-206',
  CS303: 'B-101',
  CS304: 'B-104',
  CS305: 'C-302',
  MA301: 'A-110',
};

const LAB_ROOM = 'Lab 3';

/** First course of each day; the rest of the day rotates from it. */
const DAY_START = { 1: 0, 2: 1, 3: 2, 4: 5, 5: 3, 6: 4 };
/** Number of taught periods on each day. Saturday is a short day. */
const DAY_LENGTH = { 1: 6, 2: 6, 3: 6, 4: 6, 5: 6, 6: 2 };

/**
 * A full week of sample classes for one section.
 * Section B starts three courses later, so the two sections differ.
 */
export function buildSampleTimetable({
  courses,
  department,
  semester,
  section,
  academicYear,
  isSample = true,
}) {
  if (!courses || courses.length === 0) {
    throw new Error('A timetable needs at least one course');
  }

  const upperSection = String(section || 'A').toUpperCase();
  const shift = upperSection === 'B' ? 3 : 0;
  const slots = [];

  for (const day of [1, 2, 3, 4, 5, 6]) {
    for (let period = 1; period <= DAY_LENGTH[day]; period += 1) {
      let courseIndex = (DAY_START[day] + shift + period - 1) % courses.length;
      let kind = 'theory';

      // Wednesday afternoon is a two-period database lab.
      if (day === 3 && period >= 5) {
        courseIndex = (DAY_START[3] + shift + 4) % courses.length;
        kind = 'lab';
      }

      // Thursday third period is a tutorial.
      if (day === 4 && period === 3) {
        kind = 'tutorial';
      }

      const course = courses[courseIndex];
      const periodInfo = PERIODS[period - 1];

      const slot = {
        day,
        period,
        course: course._id,
        faculty: course.faculty,
        room: kind === 'lab' ? LAB_ROOM : ROOMS[course.code] || 'A-101',
        kind,
      };

      // One cancelled class, so the student view can show that state.
      if (upperSection === 'A' && day === 6 && period === 2) {
        slot.cancelled = true;
        slot.note = 'Cancelled — faculty on duty leave';
      }

      slots.push({ ...slot, start: periodInfo.start, end: periodInfo.end });
    }
  }

  return {
    academicYear,
    semester,
    department,
    section: upperSection,
    status: 'published',
    periods: PERIODS,
    breaks: BREAKS,
    slots,
    publishedAt: new Date(),
    isSample,
  };
}
