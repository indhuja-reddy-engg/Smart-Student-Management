import mongoose from 'mongoose';
import Attendance from '../models/Attendance.js';
import Mark from '../models/Mark.js';
import Assignment from '../models/Assignment.js';
import Submission from '../models/Submission.js';
import AcademicEvent from '../models/AcademicEvent.js';
import Student from '../models/Student.js';
import { percentage, ATTENDANCE_THRESHOLD } from '../utils/academic.js';
import { env } from '../config/env.js';

/**
 * Builds the facts the assistant may use. Everything here comes from stored
 * records for the signed-in student. Nothing is made up by the model.
 */
export async function buildStudentContext(studentId) {
  const student = await Student.findById(studentId)
    .populate('courses', 'code title faculty')
    .lean();

  if (!student) return null;

  const courseIds = student.courses.map((course) => course._id);

  const [attendance, marks, assignments, submissions, events] = await Promise.all([
    Attendance.aggregate([
      { $match: { student: new mongoose.Types.ObjectId(String(studentId)) } },
      {
        $group: {
          _id: '$course',
          total: { $sum: 1 },
          present: { $sum: { $cond: [{ $in: ['$status', ['present', 'late']] }, 1, 0] } },
        },
      },
    ]),
    Mark.find({ student: studentId }).populate('course', 'code title').lean(),
    Assignment.find({ course: { $in: courseIds } }).populate('course', 'code title').lean(),
    Submission.find({ student: studentId }).lean(),
    AcademicEvent.find({ date: { $gte: new Date() } }).sort({ date: 1 }).limit(8).lean(),
  ]);

  const attendanceMap = new Map(attendance.map((row) => [String(row._id), row]));

  const courses = student.courses.map((course) => {
    const row = attendanceMap.get(String(course._id)) || { total: 0, present: 0 };
    const courseMarks = marks.filter((mark) => String(mark.course?._id) === String(course._id));
    const scored = courseMarks.reduce((sum, mark) => sum + mark.score, 0);
    const maxScored = courseMarks.reduce((sum, mark) => sum + mark.maxScore, 0);

    return {
      code: course.code,
      title: course.title,
      faculty: course.faculty,
      attendancePct: percentage(row.present, row.total),
      classes: row.total,
      score: maxScored ? percentage(scored, maxScored) : 0,
      assessments: courseMarks.length,
    };
  });

  const totalSessions = attendance.reduce((sum, row) => sum + row.total, 0);
  const totalPresent = attendance.reduce((sum, row) => sum + row.present, 0);
  const averageScore =
    courses.length > 0
      ? Math.round((courses.reduce((sum, course) => sum + course.score, 0) / courses.length) * 10) / 10
      : 0;

  const submitted = new Set(submissions.map((row) => String(row.assignment)));
  const now = Date.now();

  const pending = assignments
    .filter((assignment) => !submitted.has(String(assignment._id)))
    .map((assignment) => ({
      title: assignment.title,
      course: assignment.course?.code,
      dueDate: assignment.dueDate,
      overdue: new Date(assignment.dueDate).getTime() < now,
    }))
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));

  return {
    name: student.name,
    rollNumber: student.rollNumber,
    semester: student.semester,
    attendancePct: percentage(totalPresent, totalSessions),
    classes: totalSessions,
    attended: totalPresent,
    attendanceThreshold: ATTENDANCE_THRESHOLD,
    averageScore,
    courses,
    weakest: [...courses].sort((a, b) => a.score - b.score).slice(0, 2),
    lowestAttendance: [...courses].sort((a, b) => a.attendancePct - b.attendancePct).slice(0, 2),
    pending,
    graded: submissions
      .filter((row) => row.status === 'graded')
      .map((row) => {
        const assignment = assignments.find((item) => String(item._id) === String(row.assignment));
        return {
          title: assignment?.title,
          course: assignment?.course?.code,
          marks: row.marks,
          maxMarks: assignment?.maxMarks,
          feedback: row.feedback,
        };
      }),
    events: events.map((event) => ({
      title: event.title,
      kind: event.kind,
      date: event.date,
      venue: event.venue,
    })),
  };
}

/** A compact text form of the context, used in the prompt. */
function contextText(context) {
  const lines = [
    `Student: ${context.name} (${context.rollNumber}), semester ${context.semester}.`,
    `Overall attendance: ${context.attendancePct}% (${context.attended} of ${context.classes} classes). Requirement: ${context.attendanceThreshold}%.`,
    `Average assessment score: ${context.averageScore}%.`,
    'Courses:',
    ...context.courses.map(
      (course) => `- ${course.code} ${course.title}: attendance ${course.attendancePct}%, score ${course.score}%`
    ),
    context.pending.length > 0
      ? 'Pending assignments:'
      : 'Pending assignments: none.',
    ...context.pending.map(
      (item) =>
        `- ${item.title} (${item.course}) due ${new Date(item.dueDate).toDateString()}${item.overdue ? ' - OVERDUE' : ''}`
    ),
    'Upcoming academic events:',
    ...context.events.map(
      (event) => `- ${event.kind}: ${event.title} on ${new Date(event.date).toDateString()}`
    ),
  ];

  return lines.join('\n');
}

const SYSTEM_PROMPT = `You are the academic assistant of a college student management system.
Answer only from the STUDENT RECORD below. Never invent attendance, marks, assignments or dates.
Use short, clear sentences. Be practical and encouraging. If the record does not contain the answer, say so plainly.
Refer to at most three subjects and two next actions. This is not medical or legal advice.`;

/**
 * Calls Gemini when a key is configured. Returns null on any failure so the
 * caller can fall back to the rule-based answer.
 */
export async function askGemini(context, question) {
  if (!env.geminiApiKey) return null;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.geminiModel}:generateContent?key=${env.geminiApiKey}`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `STUDENT RECORD\n${contextText(context)}\n\nQUESTION\n${question}`,
              },
            ],
          },
        ],
        generationConfig: { temperature: 0.3, maxOutputTokens: 400 },
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      console.warn(`Gemini request failed (${response.status}): ${body.slice(0, 200)}`);
      return null;
    }

    const payload = await response.json();
    const text = payload?.candidates?.[0]?.content?.parts?.map((part) => part.text).join(' ').trim();
    return text || null;
  } catch (error) {
    console.warn(`Gemini unavailable: ${error.message}`);
    return null;
  }
}

/**
 * Answers the common questions directly from the record, with no external
 * service. This is the fallback when Gemini is not configured or fails.
 */
export function ruleAnswer(context, question) {
  const text = question.toLowerCase();

  if (/attendance|present|absent/.test(text)) {
    const gap = context.attendanceThreshold - context.attendancePct;
    const weakest = context.lowestAttendance[0];
    return [
      `Your overall attendance is ${context.attendancePct}% (${context.attended} of ${context.classes} classes).`,
      gap > 0
        ? `That is ${gap.toFixed(1)} points below the ${context.attendanceThreshold}% requirement.`
        : `That is above the ${context.attendanceThreshold}% requirement.`,
      weakest
        ? `Your lowest course is ${weakest.code} at ${weakest.attendancePct}%. Attend its next classes first.`
        : '',
    ]
      .filter(Boolean)
      .join(' ');
  }

  if (/pending|assignment|submit|due/.test(text)) {
    if (context.pending.length === 0) {
      return 'You have no pending assignments in your enrolled courses.';
    }
    const next = context.pending.slice(0, 3);
    return `You have ${context.pending.length} pending assignment${context.pending.length === 1 ? '' : 's'}: ${next
      .map(
        (item) =>
          `${item.title} (${item.course}) due ${new Date(item.dueDate).toDateString()}${item.overdue ? ', overdue' : ''}`
      )
      .join('; ')}. Start with the one that is due first.`;
  }

  if (/exam|test|internal/.test(text)) {
    const exams = context.events.filter((event) => event.kind === 'exam');
    if (exams.length === 0) return 'No examinations are listed in the academic calendar.';
    return `Upcoming examinations: ${exams
      .map((event) => `${event.title} on ${new Date(event.date).toDateString()}`)
      .join('; ')}.`;
  }

  if (/improve|weak|subject|score|marks|study/.test(text)) {
    if (context.weakest.length === 0) {
      return 'No assessment marks are recorded for you yet, so there is no weak subject to report.';
    }
    const subjects = context.weakest
      .map((course) => `${course.title} (${course.score}%)`)
      .join(' and ');
    return `Your two lowest scores are ${subjects}. Revise them in short daily blocks, and do the practice questions for each unit before the next internal.`;
  }

  return [
    `Your attendance is ${context.attendancePct}% and your average score is ${context.averageScore}%.`,
    context.pending.length > 0
      ? `You have ${context.pending.length} pending assignment${context.pending.length === 1 ? '' : 's'}.`
      : 'You have no pending assignments.',
    'Ask me about attendance, marks, pending assignments or examinations.',
  ].join(' ');
}
