import mongoose from 'mongoose';
import Syllabus from '../models/Syllabus.js';
import Course from '../models/Course.js';
import Faculty from '../models/Faculty.js';
import { percentage } from '../utils/academic.js';
import {
  byPlannedDate,
  campusDateKey,
  syllabusView,
  topicWithContext,
} from '../utils/syllabus.js';

const MAX_TOPICS = 200;
const POPULATE = [
  { path: 'course', select: 'code title semester' },
  { path: 'faculty', select: 'name employeeId email department designation' },
];

const clean = (value) => (typeof value === 'string' ? value.trim() : '');

function badRequest(res, message) {
  return res.status(400).json({ success: false, message });
}

function forbidden(res, message) {
  return res.status(403).json({ success: false, message });
}

function notFound(res, message) {
  return res.status(404).json({ success: false, message });
}

/**
 * Validates an incoming topic list.
 * Completion fields are never taken from the request body. When an admin
 * edits a syllabus, existing topics keep their saved progress by id.
 */
function parseTopics(input, existing = []) {
  if (!Array.isArray(input) || input.length === 0) {
    return { message: 'Add at least one topic to the syllabus' };
  }

  if (input.length > MAX_TOPICS) {
    return { message: `A syllabus can hold at most ${MAX_TOPICS} topics` };
  }

  const existingById = new Map(existing.map((topic) => [String(topic._id), topic]));
  const topics = [];

  for (let index = 0; index < input.length; index += 1) {
    const raw = input[index] || {};
    const position = `Topic ${index + 1}`;
    const unitNumber = Number(raw.unitNumber);
    const unitTitle = clean(raw.unitTitle);
    const title = clean(raw.title);
    const description = clean(raw.description);
    const planned = raw.plannedDate;

    if (!title) return { message: `${position}: a topic title is required` };
    if (title.length > 200) return { message: `${position}: the topic title is too long` };
    if (!unitTitle) return { message: `${position}: a unit title is required` };
    if (unitTitle.length > 160) return { message: `${position}: the unit title is too long` };
    if (!Number.isInteger(unitNumber) || unitNumber < 1 || unitNumber > 30) {
      return { message: `${position}: unit number must be a whole number between 1 and 30` };
    }
    if (!planned || Number.isNaN(new Date(planned).getTime())) {
      return { message: `${position}: choose a valid planned teaching date` };
    }
    if (description.length > 2000) {
      return { message: `${position}: the description is too long` };
    }

    let estimatedDuration = null;
    if (
      raw.estimatedDuration !== undefined &&
      raw.estimatedDuration !== null &&
      raw.estimatedDuration !== ''
    ) {
      estimatedDuration = Number(raw.estimatedDuration);
      if (!Number.isFinite(estimatedDuration) || estimatedDuration < 1 || estimatedDuration > 600) {
        return { message: `${position}: estimated duration must be between 1 and 600 minutes` };
      }
    }

    const previous = raw.id ? existingById.get(String(raw.id)) : null;

    topics.push({
      ...(previous ? { _id: previous._id } : {}),
      unitNumber,
      unitTitle,
      title,
      description,
      plannedDate: new Date(planned),
      estimatedDuration,
      completionStatus: previous?.completionStatus || 'pending',
      completedAt: previous?.completedAt || null,
      completedBy: previous?.completedBy || null,
      completedByName: previous?.completedByName || '',
      completionNote: previous?.completionNote || '',
    });
  }

  return { topics };
}

/** Reads one syllabus fresh from the database with its references filled in. */
async function populatedSyllabus(id) {
  return Syllabus.findById(id).populate(POPULATE).lean();
}

function handleSaveError(res, error) {
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message:
        'This faculty member already has a syllabus for that course in this academic year and semester',
    });
  }

  if (error.name === 'ValidationError') {
    const first = Object.values(error.errors)[0];
    return badRequest(res, first?.message || 'The syllabus data is not valid');
  }

  throw error;
}

/**
 * GET /api/syllabus
 * Admin: every syllabus. Faculty: only the syllabi assigned to them.
 * Students are blocked by the route guard before this runs.
 */
export async function listSyllabi(req, res) {
  const filter = {};

  if (req.user.role === 'faculty') {
    if (!req.faculty) {
      return forbidden(res, 'This account is not linked to a faculty record');
    }
    filter.faculty = req.faculty._id;
  } else if (req.user.role !== 'admin') {
    return forbidden(res, 'Your role does not allow this action');
  }

  const todayKey = campusDateKey();
  const docs = await Syllabus.find(filter).populate(POPULATE).sort({ createdAt: -1 }).lean();

  res.json({ success: true, data: docs.map((doc) => syllabusView(doc, todayKey)) });
}

/** GET /api/syllabus/:id - admin, or the faculty member assigned to it. */
export async function getSyllabus(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return notFound(res, 'Syllabus not found');
  }

  const doc = await populatedSyllabus(req.params.id);

  if (!doc) {
    return notFound(res, 'Syllabus not found');
  }

  if (req.user.role === 'faculty') {
    if (!req.faculty || String(doc.faculty?._id) !== String(req.faculty._id)) {
      return forbidden(res, 'You can only open the syllabus assigned to you');
    }
  } else if (req.user.role !== 'admin') {
    return forbidden(res, 'Your role does not allow this action');
  }

  res.json({ success: true, data: syllabusView(doc) });
}

/** POST /api/syllabus - admin only. */
export async function createSyllabus(req, res) {
  const {
    course,
    faculty,
    academicYear: yearInput,
    semester: semesterInput,
    topics: topicInput,
  } = req.body || {};

  if (!mongoose.isValidObjectId(course)) {
    return badRequest(res, 'Choose a valid course');
  }

  if (!mongoose.isValidObjectId(faculty)) {
    return badRequest(res, 'Choose a faculty member to assign the syllabus');
  }

  const academicYear = clean(yearInput);

  if (!academicYear) {
    return badRequest(res, 'Academic year is required');
  }

  if (academicYear.length > 20) {
    return badRequest(res, 'Academic year is too long');
  }

  const [courseDoc, facultyDoc] = await Promise.all([
    Course.findById(course).lean(),
    Faculty.findById(faculty).lean(),
  ]);

  if (!courseDoc) {
    return notFound(res, 'Course not found');
  }

  if (!facultyDoc) {
    return notFound(res, 'Faculty member not found');
  }

  const semester =
    semesterInput === undefined || semesterInput === null || semesterInput === ''
      ? courseDoc.semester
      : Number(semesterInput);

  if (!Number.isInteger(semester) || semester < 1 || semester > 8) {
    return badRequest(res, 'Semester must be a whole number between 1 and 8');
  }

  const parsed = parseTopics(topicInput);

  if (parsed.message) {
    return badRequest(res, parsed.message);
  }

  try {
    const created = await Syllabus.create({
      course: courseDoc._id,
      faculty: facultyDoc._id,
      academicYear,
      semester,
      topics: parsed.topics,
      createdBy: req.user._id,
    });

    const doc = await populatedSyllabus(created._id);
    res.status(201).json({ success: true, data: syllabusView(doc) });
  } catch (error) {
    return handleSaveError(res, error);
  }
}

/**
 * PATCH /api/syllabus/:id - admin only.
 * Can edit details, reassign the faculty member and replace or update topics.
 */
export async function updateSyllabus(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return notFound(res, 'Syllabus not found');
  }

  const syllabus = await Syllabus.findById(req.params.id);

  if (!syllabus) {
    return notFound(res, 'Syllabus not found');
  }

  const body = req.body || {};

  if (body.course !== undefined) {
    if (!mongoose.isValidObjectId(body.course)) {
      return badRequest(res, 'Choose a valid course');
    }
    const courseDoc = await Course.findById(body.course).lean();
    if (!courseDoc) {
      return notFound(res, 'Course not found');
    }
    syllabus.course = courseDoc._id;
  }

  if (body.faculty !== undefined) {
    if (!mongoose.isValidObjectId(body.faculty)) {
      return badRequest(res, 'Choose a valid faculty member');
    }
    const facultyDoc = await Faculty.findById(body.faculty).lean();
    if (!facultyDoc) {
      return notFound(res, 'Faculty member not found');
    }
    syllabus.faculty = facultyDoc._id;
  }

  if (body.academicYear !== undefined) {
    const academicYear = clean(body.academicYear);
    if (!academicYear) {
      return badRequest(res, 'Academic year is required');
    }
    if (academicYear.length > 20) {
      return badRequest(res, 'Academic year is too long');
    }
    syllabus.academicYear = academicYear;
  }

  if (body.semester !== undefined) {
    const semester = Number(body.semester);
    if (!Number.isInteger(semester) || semester < 1 || semester > 8) {
      return badRequest(res, 'Semester must be a whole number between 1 and 8');
    }
    syllabus.semester = semester;
  }

  if (body.topics !== undefined) {
    const parsed = parseTopics(body.topics, syllabus.topics);

    if (parsed.message) {
      return badRequest(res, parsed.message);
    }

    // Existing topics keep their saved progress. New topics start as pending.
    syllabus.topics = parsed.topics;
  }

  try {
    await syllabus.save();
  } catch (error) {
    return handleSaveError(res, error);
  }

  const doc = await populatedSyllabus(syllabus._id);
  res.json({ success: true, data: syllabusView(doc) });
}

/** DELETE /api/syllabus/:id - admin only. */
export async function deleteSyllabus(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return notFound(res, 'Syllabus not found');
  }

  const deleted = await Syllabus.findByIdAndDelete(req.params.id);

  if (!deleted) {
    return notFound(res, 'Syllabus not found');
  }

  res.json({ success: true, message: 'Syllabus removed' });
}

/**
 * PATCH /api/syllabus/:id/topics/:topicId/progress - assigned faculty only.
 * Saves the completion status, date, faculty member and optional note.
 * This is the only field set a faculty account can change on a syllabus.
 */
export async function updateTopicProgress(req, res) {
  if (!mongoose.isValidObjectId(req.params.id) || !mongoose.isValidObjectId(req.params.topicId)) {
    return notFound(res, 'Topic not found');
  }

  if (!req.faculty) {
    return forbidden(res, 'This account is not linked to a faculty record');
  }

  const syllabus = await Syllabus.findById(req.params.id);

  if (!syllabus) {
    return notFound(res, 'Syllabus not found');
  }

  if (String(syllabus.faculty) !== String(req.faculty._id)) {
    return forbidden(res, 'You can only update your own teaching progress');
  }

  const topic = syllabus.topics.id(req.params.topicId);

  if (!topic) {
    return notFound(res, 'Topic not found');
  }

  const body = req.body || {};
  const completed = body.completed === undefined ? true : body.completed;

  if (typeof completed !== 'boolean') {
    return badRequest(res, 'completed must be true or false');
  }

  const note = clean(body.completionNote);

  if (note.length > 1000) {
    return badRequest(res, 'The completion note is too long');
  }

  if (completed) {
    topic.completionStatus = 'completed';
    topic.completedAt = new Date();
    topic.completedBy = req.faculty._id;
    topic.completedByName = req.faculty.name;
    topic.completionNote = note;
  } else {
    topic.completionStatus = 'pending';
    topic.completedAt = null;
    topic.completedBy = null;
    topic.completedByName = '';
    topic.completionNote = '';
  }

  await syllabus.save();

  const doc = await populatedSyllabus(syllabus._id);
  res.json({ success: true, data: syllabusView(doc) });
}

/**
 * GET /api/syllabus/mine/summary - faculty only.
 * The faculty dashboard figures: today's plan, upcoming, overdue, completed.
 */
export async function mySyllabusSummary(req, res) {
  if (req.user.role !== 'faculty' || !req.faculty) {
    return forbidden(res, 'This account is not linked to a faculty record');
  }

  const todayKey = campusDateKey();
  const docs = await Syllabus.find({ faculty: req.faculty._id })
    .populate(POPULATE)
    .lean();
  const syllabi = docs.map((doc) => syllabusView(doc, todayKey));

  const allTopics = syllabi.flatMap((syllabus) =>
    syllabus.topics.map((topic) => topicWithContext(topic, syllabus))
  );

  const total = allTopics.length;
  const completedTopics = allTopics.filter((topic) => topic.status === 'completed');
  const overdueTopics = allTopics
    .filter((topic) => topic.status === 'overdue')
    .sort(byPlannedDate);
  const todayTopics = allTopics.filter((topic) => topic.isToday).sort(byPlannedDate);
  const upcomingTopics = allTopics
    .filter(
      (topic) =>
        topic.status !== 'completed' && campusDateKey(topic.plannedDate) > todayKey
    )
    .sort(byPlannedDate);
  const recentCompleted = [...completedTopics]
    .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt))
    .slice(0, 8);

  const completed = completedTopics.length;

  res.json({
    success: true,
    data: {
      faculty: {
        id: String(req.faculty._id),
        name: req.faculty.name,
        employeeId: req.faculty.employeeId,
        department: req.faculty.department,
        designation: req.faculty.designation,
      },
      stats: {
        syllabi: syllabi.length,
        totalTopics: total,
        completedTopics: completed,
        pendingTopics: total - completed,
        overdueTopics: overdueTopics.length,
        todayTopics: todayTopics.filter((topic) => topic.status !== 'completed').length,
        upcomingTopics: upcomingTopics.length,
        completionPct: percentage(completed, total),
      },
      syllabi,
      todayTopics,
      upcomingTopics: upcomingTopics.slice(0, 30),
      overdueTopics,
      recentCompleted,
    },
  });
}

/**
 * GET /api/syllabus/overview - admin only.
 * Total assigned syllabi, overall completion, faculty-wise, course-wise and
 * overdue work across every syllabus.
 */
export async function syllabusOverview(req, res) {
  const todayKey = campusDateKey();
  const docs = await Syllabus.find().populate(POPULATE).lean();
  const syllabi = docs.map((doc) => syllabusView(doc, todayKey));

  const facultyMap = new Map();
  const courseMap = new Map();
  const overdueTopics = [];
  let totalTopics = 0;
  let completedTopics = 0;
  let overdueCount = 0;

  syllabi.forEach((syllabus) => {
    const faculty = facultyMap.get(syllabus.faculty.id) || {
      id: syllabus.faculty.id,
      name: syllabus.faculty.name || 'Unknown faculty',
      employeeId: syllabus.faculty.employeeId,
      department: syllabus.faculty.department,
      syllabi: 0,
      totalTopics: 0,
      completedTopics: 0,
      pendingTopics: 0,
      overdueTopics: 0,
    };
    faculty.syllabi += 1;
    faculty.totalTopics += syllabus.progress.total;
    faculty.completedTopics += syllabus.progress.completed;
    faculty.pendingTopics += syllabus.progress.pending;
    faculty.overdueTopics += syllabus.progress.overdue;
    facultyMap.set(faculty.id, faculty);

    const course = courseMap.get(syllabus.course.id) || {
      id: syllabus.course.id,
      code: syllabus.course.code,
      title: syllabus.course.title,
      faculty: [],
      syllabi: 0,
      totalTopics: 0,
      completedTopics: 0,
      pendingTopics: 0,
      overdueTopics: 0,
    };
    course.syllabi += 1;
    course.totalTopics += syllabus.progress.total;
    course.completedTopics += syllabus.progress.completed;
    course.pendingTopics += syllabus.progress.pending;
    course.overdueTopics += syllabus.progress.overdue;
    if (syllabus.faculty.name && !course.faculty.includes(syllabus.faculty.name)) {
      course.faculty.push(syllabus.faculty.name);
    }
    courseMap.set(course.id, course);

    totalTopics += syllabus.progress.total;
    completedTopics += syllabus.progress.completed;
    overdueCount += syllabus.progress.overdue;

    syllabus.topics
      .filter((topic) => topic.status === 'overdue')
      .forEach((topic) => overdueTopics.push(topicWithContext(topic, syllabus)));
  });

  const facultyWise = [...facultyMap.values()]
    .map((row) => ({
      ...row,
      completionPct: percentage(row.completedTopics, row.totalTopics),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const courseWise = [...courseMap.values()]
    .map((row) => ({
      ...row,
      completionPct: percentage(row.completedTopics, row.totalTopics),
    }))
    .sort((a, b) => a.code.localeCompare(b.code));

  res.json({
    success: true,
    data: {
      totals: {
        syllabi: syllabi.length,
        totalTopics,
        completedTopics,
        pendingTopics: totalTopics - completedTopics,
        overdueTopics: overdueCount,
        completionPct: percentage(completedTopics, totalTopics),
      },
      facultyWise,
      courseWise,
      overdueTopics: overdueTopics.sort(byPlannedDate).slice(0, 50),
    },
  });
}
