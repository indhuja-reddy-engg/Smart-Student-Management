import AcademicRecord from '../models/AcademicRecord.js';
import Student from '../models/Student.js';

/**
 * The grade scale, the sample semester plan and every calculation for the
 * Academic history page. SGPA and CGPA are computed here from stored subject
 * rows only, so the page never invents a figure.
 */

export const GRADE_SCALE = [
  { grade: 'O', min: 90, points: 10 },
  { grade: 'A+', min: 80, points: 9 },
  { grade: 'A', min: 70, points: 8 },
  { grade: 'B+', min: 60, points: 7 },
  { grade: 'B', min: 50, points: 6 },
  { grade: 'C', min: 45, points: 5 },
  { grade: 'P', min: 40, points: 4 },
  { grade: 'F', min: 0, points: 0 },
];

export const PASS_MARK = 40;

export function gradeFor(total) {
  const value = Number(total) || 0;
  const band = GRADE_SCALE.find((row) => value >= row.min) || GRADE_SCALE[GRADE_SCALE.length - 1];
  return { grade: band.grade, points: band.points };
}

const round2 = (value) => Math.round(value * 100) / 100;

/** Subject plan for semesters 1 to 4 of the Computer Science programme. */
export const HISTORY_SUBJECTS = {
  1: [
    { code: 'MA101', title: 'Engineering Mathematics I', credits: 4 },
    { code: 'PH101', title: 'Engineering Physics', credits: 3 },
    { code: 'CS101', title: 'Programming Fundamentals', credits: 4 },
    { code: 'CS102', title: 'Digital Logic Design', credits: 3 },
    { code: 'EN101', title: 'Communication Skills', credits: 2 },
    { code: 'ME101', title: 'Engineering Graphics', credits: 2 },
  ],
  2: [
    { code: 'MA102', title: 'Engineering Mathematics II', credits: 4 },
    { code: 'CS103', title: 'Object Oriented Programming', credits: 4 },
    { code: 'CS104', title: 'Data Structures', credits: 3 },
    { code: 'EC102', title: 'Basic Electronics', credits: 3 },
    { code: 'CS105', title: 'Python Programming', credits: 2 },
    { code: 'EV101', title: 'Environmental Studies', credits: 2 },
  ],
  3: [
    { code: 'CS201', title: 'Discrete Structures', credits: 4 },
    { code: 'CS202', title: 'Computer Organization', credits: 4 },
    { code: 'CS203', title: 'Operating Systems', credits: 4 },
    { code: 'MA201', title: 'Probability and Statistics', credits: 3 },
    { code: 'CS204', title: 'Database Systems', credits: 3 },
    { code: 'HS201', title: 'Economics for Engineers', credits: 2 },
  ],
  4: [
    { code: 'CS205', title: 'Design and Analysis of Algorithms', credits: 4 },
    { code: 'CS206', title: 'Computer Networks', credits: 4 },
    { code: 'CS207', title: 'Software Engineering', credits: 3 },
    { code: 'CS208', title: 'Microprocessors', credits: 3 },
    { code: 'MA202', title: 'Numerical Methods', credits: 3 },
    { code: 'HS202', title: 'Management Principles', credits: 2 },
  ],
};

/** A small repeatable random generator, seeded from the roll number. */
function mulberry32(seed) {
  let a = seed;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(text) {
  let hash = 2166136261;
  const value = String(text || 'student');
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** The academic year of a past semester, counted back from the current one. */
export function academicYearForSemester(currentSemester, currentAcademicYear, semester) {
  const startYear = Number(String(currentAcademicYear || '').slice(0, 4)) || new Date().getFullYear();
  const back = Math.ceil((currentSemester - semester) / 2);
  const start = startYear - Math.max(0, back);
  return `${start}-${String(start + 1).slice(-2)}`;
}

/**
 * Builds the semester sheets for one student.
 * `marksByCourse` holds the real internal marks of the current semester, keyed
 * by course id, so the running semester matches the mark register.
 */
export function buildAcademicRecords({
  student,
  courses = [],
  marksByCourse = new Map(),
  currentSemester = 5,
  currentAcademicYear,
  isSample = true,
}) {
  const random = mulberry32(hashSeed(student.rollNumber || student._id));
  const ability = 0.5 + random() * 0.4;
  const records = [];

  for (let semester = 1; semester < currentSemester; semester += 1) {
    const plan = HISTORY_SUBJECTS[semester] || HISTORY_SUBJECTS[((semester - 1) % 4) + 1];

    const subjects = plan.map((item, index) => {
      const noise = (random() - 0.5) * 0.16;
      const ratio = clamp(ability + (semester - 1) * 0.012 + noise, 0.3, 0.98);

      let internal = Math.round(ratio * 40);
      let external = Math.round(clamp(ratio + (random() - 0.5) * 0.08, 0, 1) * 60);
      let total = internal + external;
      let attempts = 1;
      let wasBacklog = false;
      let cleared = false;
      let clearedIn = null;

      // A few students carry one backlog, and some of them clear it later.
      if (semester === 3 && index === 2 && random() < 0.22) {
        wasBacklog = true;
        attempts = 2;
        cleared = random() < 0.6;
        clearedIn = cleared ? 4 : null;
        total = cleared
          ? 44 + Math.round(random() * 12)
          : 32 + Math.round(random() * 7);
        internal = Math.round(total * 0.4);
        external = total - internal;
      }

      const passed = total >= PASS_MARK;
      const { grade, points } = gradeFor(total);

      return {
        code: item.code,
        title: item.title,
        credits: item.credits,
        internal,
        internalMax: 40,
        external,
        externalMax: 60,
        total,
        maxTotal: 100,
        grade: passed ? grade : 'F',
        gradePoints: passed ? points : 0,
        status: passed ? 'pass' : 'fail',
        attempts,
        wasBacklog,
        cleared,
        clearedIn,
      };
    });

    const startYear = Number(academicYearForSemester(currentSemester, currentAcademicYear, semester).slice(0, 4));

    records.push({
      student: student._id,
      semester,
      academicYear: academicYearForSemester(currentSemester, currentAcademicYear, semester),
      status: 'published',
      publishedAt: new Date(`${startYear}-${semester % 2 === 0 ? '12' : '06'}-20`),
      subjects,
      isSample,
    });
  }

  // The running semester: internal marks come from the mark register only.
  if (currentSemester >= 1 && courses.length > 0) {
    const subjects = courses.map((course) => {
      const marks = marksByCourse.get(String(course._id)) || null;
      const internal = marks ? Math.round(marks.score) : null;
      const internalMax = marks ? Math.round(marks.maxScore) : null;

      return {
        code: course.code,
        title: course.title,
        credits: course.credits,
        internal,
        internalMax,
        external: null,
        externalMax: 60,
        total: null,
        maxTotal: 100,
        grade: null,
        gradePoints: null,
        status: 'in progress',
        attempts: 1,
        wasBacklog: false,
        cleared: false,
        clearedIn: null,
      };
    });

    records.push({
      student: student._id,
      semester: currentSemester,
      academicYear: currentAcademicYear,
      status: 'in progress',
      publishedAt: null,
      subjects,
      isSample,
    });
  }

  return records;
}

/** SGPA from the graded subjects of one sheet. */
export function sgpaOf(subjects = []) {
  const graded = subjects.filter(
    (subject) => subject.status !== 'in progress' && Number.isFinite(subject.gradePoints)
  );
  const credits = graded.reduce((sum, subject) => sum + subject.credits, 0);
  if (credits === 0) return null;
  const points = graded.reduce((sum, subject) => sum + subject.gradePoints * subject.credits, 0);
  return round2(points / credits);
}

/** Turns the stored sheets into the page data. */
export function shapeAcademicHistory(student, records) {
  const semesters = records.map((record) => {
    const inProgress = record.status === 'in progress';
    const graded = record.subjects.filter(
      (subject) => subject.status !== 'in progress' && Number.isFinite(subject.gradePoints)
    );

    const creditsTotal = record.subjects.reduce((sum, subject) => sum + subject.credits, 0);
    const creditsEarned = inProgress
      ? 0
      : graded
          .filter((subject) => subject.status === 'pass')
          .reduce((sum, subject) => sum + subject.credits, 0);
    const failed = record.subjects.filter((subject) => subject.status === 'fail').length;

    return {
      id: record._id,
      semester: record.semester,
      academicYear: record.academicYear,
      result: inProgress ? 'in progress' : failed > 0 ? 'fail' : 'pass',
      failedSubjects: failed,
      sgpa: inProgress ? null : sgpaOf(record.subjects),
      creditsTotal,
      creditsEarned,
      publishedAt: record.publishedAt,
      isSample: Boolean(record.isSample),
      subjects: record.subjects.map((subject) => ({
        code: subject.code,
        title: subject.title,
        credits: subject.credits,
        internal: subject.internal,
        internalMax: subject.internalMax,
        external: subject.external,
        externalMax: subject.externalMax,
        total: subject.total,
        maxTotal: subject.maxTotal,
        grade: subject.grade,
        gradePoints: subject.gradePoints,
        status: subject.status,
        attempts: subject.attempts,
        wasBacklog: subject.wasBacklog,
        cleared: subject.cleared,
        clearedIn: subject.clearedIn,
      })),
    };
  });

  const gradedSubjects = semesters.flatMap((semester) =>
    semester.subjects.filter(
      (subject) => subject.status !== 'in progress' && Number.isFinite(subject.gradePoints)
    )
  );

  const gradedCredits = gradedSubjects.reduce((sum, subject) => sum + subject.credits, 0);
  const gradedPoints = gradedSubjects.reduce(
    (sum, subject) => sum + subject.gradePoints * subject.credits,
    0
  );
  const cgpa = gradedCredits ? round2(gradedPoints / gradedCredits) : null;

  let runningCredits = 0;
  let runningPoints = 0;
  const progression = [];

  semesters.forEach((semester) => {
    const graded = semester.subjects.filter(
      (subject) => subject.status !== 'in progress' && Number.isFinite(subject.gradePoints)
    );

    if (graded.length === 0) return;

    runningCredits += graded.reduce((sum, subject) => sum + subject.credits, 0);
    runningPoints += graded.reduce((sum, subject) => sum + subject.gradePoints * subject.credits, 0);
    progression.push({
      semester: semester.semester,
      sgpa: semester.sgpa,
      cgpa: round2(runningPoints / runningCredits),
    });
  });

  const creditsTotal = semesters.reduce((sum, semester) => sum + semester.creditsTotal, 0);
  const creditsEarned = semesters.reduce((sum, semester) => sum + semester.creditsEarned, 0);

  const backlogs = [];
  const clearedBacklogs = [];

  semesters.forEach((semester) => {
    semester.subjects.forEach((subject) => {
      if (!subject.wasBacklog) return;
      const entry = {
        code: subject.code,
        title: subject.title,
        semester: semester.semester,
        credits: subject.credits,
        total: subject.total,
        attempts: subject.attempts,
        cleared: subject.cleared,
        clearedIn: subject.clearedIn,
      };
      if (subject.cleared) clearedBacklogs.push(entry);
      else backlogs.push(entry);
    });
  });

  return {
    student: {
      id: student._id,
      name: student.name,
      rollNumber: student.rollNumber,
      program: student.program,
      department: student.department,
      section: student.section,
      batch: student.batch,
      semester: student.semester,
      academicYear: student.academicYear,
      achievements: (student.achievements || []).map((item) => ({
        title: item.title,
        category: item.category,
        awardedOn: item.awardedOn,
        description: item.description,
      })),
    },
    meta: {
      cgpa,
      creditsTotal,
      creditsEarned,
      progressPct: creditsTotal ? Math.round((creditsEarned / creditsTotal) * 100) : 0,
      semestersCompleted: semesters.filter((semester) => semester.result !== 'in progress').length,
      activeBacklogs: backlogs.length,
      clearedBacklogs: clearedBacklogs.length,
      currentSemester: student.semester,
      currentAcademicYear: student.academicYear,
      isSample: semesters.some((semester) => semester.isSample),
      passMark: PASS_MARK,
      gradeScale: GRADE_SCALE,
    },
    semesters,
    progression,
    backlogs,
    clearedBacklogs,
  };
}

/** Reads one student's records and shapes them. The id comes from the token. */
export async function loadAcademicHistory(studentId) {
  const student = await Student.findById(studentId)
    .select(
      'name rollNumber program department semester section batch academicYear achievements'
    )
    .lean();

  if (!student) return null;

  const records = await AcademicRecord.find({ student: studentId }).sort({ semester: 1 }).lean();
  return shapeAcademicHistory(student, records);
}

