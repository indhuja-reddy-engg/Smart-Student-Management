import { ACADEMIC_TIMEZONE, percentage } from './academic.js';

/**
 * Helpers that turn stored syllabus records into the shapes the API returns.
 * All "today" and "overdue" checks use the campus calendar day, so a topic is
 * never overdue early because of a server timezone difference.
 */

/** The campus calendar date of a moment, as YYYY-MM-DD. */
export function campusDateKey(value = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ACADEMIC_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(value));
}

/** One topic with its live status for the campus day. */
export function topicView(topic, todayKey) {
  const plannedKey = campusDateKey(topic.plannedDate);
  const completed = topic.completionStatus === 'completed';
  const overdue = !completed && plannedKey < todayKey;

  return {
    id: String(topic._id),
    unitNumber: topic.unitNumber,
    unitTitle: topic.unitTitle,
    title: topic.title,
    description: topic.description || '',
    plannedDate: topic.plannedDate,
    estimatedDuration: topic.estimatedDuration ?? null,
    completionStatus: topic.completionStatus,
    // completed | overdue | pending
    status: completed ? 'completed' : overdue ? 'overdue' : 'pending',
    completedAt: topic.completedAt || null,
    completedByName: topic.completedByName || '',
    completionNote: topic.completionNote || '',
    isToday: plannedKey === todayKey,
  };
}

/** Counts shared by every page that shows progress. */
export function progressOf(topics, todayKey) {
  const total = topics.length;
  const completed = topics.filter((topic) => topic.completionStatus === 'completed').length;
  const overdue = topics.filter(
    (topic) =>
      topic.completionStatus !== 'completed' && campusDateKey(topic.plannedDate) < todayKey
  ).length;

  return {
    total,
    completed,
    pending: total - completed,
    overdue,
    completionPct: percentage(completed, total),
  };
}

/** Groups viewed topics by unit number, in unit order. */
function groupUnits(topics) {
  const units = new Map();

  topics.forEach((topic) => {
    if (!units.has(topic.unitNumber)) {
      units.set(topic.unitNumber, {
        unitNumber: topic.unitNumber,
        unitTitle: topic.unitTitle,
        topics: [],
      });
    }
    units.get(topic.unitNumber).topics.push(topic);
  });

  return [...units.values()].sort((a, b) => a.unitNumber - b.unitNumber);
}

/** The API shape of one syllabus with populated course and faculty. */
export function syllabusView(doc, todayKey = campusDateKey()) {
  const rawTopics = doc.topics || [];
  const topics = rawTopics.map((topic) => topicView(topic, todayKey));
  const course = doc.course && doc.course._id ? doc.course : null;
  const faculty = doc.faculty && doc.faculty._id ? doc.faculty : null;

  return {
    id: String(doc._id),
    course: course
      ? {
          id: String(course._id),
          code: course.code,
          title: course.title,
          semester: course.semester,
        }
      : { id: String(doc.course), code: '', title: '', semester: null },
    faculty: faculty
      ? {
          id: String(faculty._id),
          name: faculty.name,
          employeeId: faculty.employeeId,
          email: faculty.email,
          department: faculty.department,
          designation: faculty.designation,
        }
      : { id: String(doc.faculty), name: '', employeeId: '', email: '', department: '', designation: '' },
    academicYear: doc.academicYear,
    semester: doc.semester,
    topics,
    units: groupUnits(topics),
    progress: progressOf(rawTopics, todayKey),
  };
}

/** Adds course and syllabus context to a topic for the faculty views. */
export function topicWithContext(topic, syllabus) {
  return {
    ...topic,
    syllabusId: syllabus.id,
    course: syllabus.course,
    academicYear: syllabus.academicYear,
    semester: syllabus.semester,
  };
}

/** Sort helper: earliest planned date first. */
export function byPlannedDate(a, b) {
  return new Date(a.plannedDate) - new Date(b.plannedDate);
}
