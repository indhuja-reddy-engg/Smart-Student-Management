import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from './config/db.js';
import Course from './models/Course.js';
import Student from './models/Student.js';
import Attendance from './models/Attendance.js';
import Mark from './models/Mark.js';
import Activity from './models/Activity.js';
import AcademicEvent from './models/AcademicEvent.js';
import Faculty from './models/Faculty.js';
import User from './models/User.js';
import Assignment from './models/Assignment.js';
import Submission from './models/Submission.js';
import Notification from './models/Notification.js';
import Intervention from './models/Intervention.js';
import Timetable from './models/Timetable.js';
import AcademicRecord from './models/AcademicRecord.js';
import LeaveApplication from './models/LeaveApplication.js';
import { buildSampleTimetable } from './services/timetable.service.js';
import { buildAcademicRecords } from './services/academicHistory.service.js';
import { currentAcademicYear } from './utils/academic.js';

/**
 * Fills the database with one semester of academic records.
 * Run it with: npm run seed
 * The numbers are generated here once, then every screen reads them from the API.
 */

// Same seed, same data: makes the demo repeatable.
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

const random = mulberry32(20261213);
const ACADEMIC_YEAR = currentAcademicYear();

const startOfDay = (value) => {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
};

const pick = (list) => list[Math.floor(random() * list.length)];
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const firstNames = [
  'Aarav', 'Sneha', 'Rahul', 'Isha', 'Vivaan', 'Ananya', 'Kabir', 'Meera',
  'Arjun', 'Diya', 'Rohan', 'Priya', 'Aditya', 'Nisha', 'Karan', 'Tara',
  'Dev', 'Riya', 'Manav', 'Sara', 'Nikhil', 'Pooja', 'Yash', 'Neha',
  'Siddharth', 'Kavya', 'Harsh', 'Anjali', 'Om', 'Shreya', 'Varun', 'Ira',
];

const lastNames = [
  'Sharma', 'Patil', 'Verma', 'Nair', 'Iyer', 'Reddy', 'Joshi', 'Kapoor',
  'Menon', 'Gupta', 'Rao', 'Desai', 'Kulkarni', 'Chawla', 'Bose', 'Shah',
  'Mehta', 'Pillai', 'Sethi', 'Banerjee',
];

const faculty = [
  'Dr. Meera Iyer',
  'Prof. Anil Deshmukh',
  'Dr. Kavita Rao',
  'Prof. Sameer Kulkarni',
  'Dr. Ritu Malhotra',
  'Prof. Naveen Pillai',
];

const coursePlan = [
  { code: 'CS301', title: 'Data Structures & Algorithms', faculty: faculty[0], credits: 4 },
  { code: 'CS302', title: 'Operating Systems', faculty: faculty[1], credits: 4 },
  { code: 'CS303', title: 'Database Management Systems', faculty: faculty[2], credits: 3 },
  { code: 'CS304', title: 'Computer Networks', faculty: faculty[3], credits: 3 },
  { code: 'CS305', title: 'Software Engineering', faculty: faculty[4], credits: 3 },
  { code: 'MA301', title: 'Discrete Mathematics', faculty: faculty[5], credits: 3 },
];

const assessments = [
  { assessment: 'Internal 1', maxScore: 30 },
  { assessment: 'Internal 2', maxScore: 30 },
  { assessment: 'Assignment', maxScore: 20 },
];

function buildSessionDates() {
  const today = startOfDay(new Date());
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const dates = [];

  for (let week = 8; week >= 0; week -= 1) {
    for (const offset of [0, 2, 4]) {
      const date = new Date(monday);
      date.setDate(monday.getDate() - week * 7 + offset);
      if (date <= today) dates.push(startOfDay(date));
    }
  }

  // Always keep one session for today so "latest session" shows real numbers.
  if (!dates.some((date) => date.getTime() === today.getTime())) {
    dates.push(today);
  }

  return [...new Map(dates.map((date) => [date.toISOString(), date])).values()].sort(
    (a, b) => a - b
  );
}

async function seed() {
  await connectDB();

  console.log('Clearing old records...');
  await Promise.all([
    Student.deleteMany({}),
    Course.deleteMany({}),
    Attendance.deleteMany({}),
    Mark.deleteMany({}),
    Activity.deleteMany({}),
    AcademicEvent.deleteMany({}),
    Faculty.deleteMany({}),
    User.deleteMany({}),
    Assignment.deleteMany({}),
    Submission.deleteMany({}),
    Notification.deleteMany({}),
    Intervention.deleteMany({}),
    Timetable.deleteMany({}),
    AcademicRecord.deleteMany({}),
    LeaveApplication.deleteMany({}),
  ]);

  const courses = await Course.insertMany(
    coursePlan.map((course) => ({
      ...course,
      department: 'Computer Science',
      semester: 5,
    }))
  );

  console.log(`Created ${courses.length} courses`);

  const studentCount = 128;
  const students = [];
  const usedRolls = new Set();

  for (let index = 0; index < studentCount; index += 1) {
    let roll;
    do {
      roll = `CS23-${String(Math.floor(random() * 899) + 100)}`;
    } while (usedRolls.has(roll));
    usedRolls.add(roll);

    const name = `${pick(firstNames)} ${pick(lastNames)}`;

    students.push({
      rollNumber: roll,
      name,
      email: `${name.toLowerCase().replace(/[^a-z]+/g, '.')}${index}@college.edu`,
      phone: `+91 9${String(Math.floor(random() * 900000000) + 100000000)}`,
      program: 'B.Tech',
      department: 'Computer Science',
      semester: 5,
      section: index % 2 === 0 ? 'A' : 'B',
      batch: '2023–27',
      academicYear: ACADEMIC_YEAR,
      advisor: pick(faculty),
      status: random() < 0.02 ? 'on leave' : 'active',
      courses: courses.map((course) => course._id),
      achievements:
        index === 0
          ? [
              {
                title: 'Department merit list — Semester 4',
                category: 'Academic',
                awardedOn: new Date('2026-06-18'),
                description: 'Placed in the top ten of the Computer Science merit list.',
              },
              {
                title: 'Smart India Hackathon — finalist',
                category: 'Competition',
                awardedOn: new Date('2026-03-09'),
                description: 'Team finalist in the national software edition.',
              },
              {
                title: 'Class representative, Section A',
                category: 'Leadership',
                awardedOn: new Date('2025-08-01'),
                description: 'Elected class representative for the academic year.',
              },
            ]
          : [],
      joinedOn: new Date('2023-08-01'),
    });
  }

  const savedStudents = await Student.insertMany(students);
  console.log(`Created ${savedStudents.length} students`);

  // One published weekly timetable per section, built from the seeded courses.
  await Timetable.insertMany(
    ['A', 'B'].map((section) =>
      buildSampleTimetable({
        courses,
        department: 'Computer Science',
        semester: 5,
        section,
        academicYear: ACADEMIC_YEAR,
      })
    )
  );
  console.log('Created 2 section timetables');

  const sessionDates = buildSessionDates();
  console.log(`Building attendance for ${sessionDates.length} sessions per course`);

  // Each student has a personal attendance habit and ability level.
  const profiles = savedStudents.map(() => ({
    attendanceRate: 0.6 + random() * 0.38,
    ability: 0.38 + random() * 0.57,
  }));

  const attendanceDocs = [];

  savedStudents.forEach((student, studentIndex) => {
    const profile = profiles[studentIndex];

    courses.forEach((course, courseIndex) => {
      const courseFactor = 0.94 + ((courseIndex * 7) % 10) / 100;

      sessionDates.forEach((date, sessionIndex) => {
        const weekBoost = 1 + (sessionIndex / sessionDates.length) * 0.04;
        const chance = clamp(profile.attendanceRate * courseFactor * weekBoost, 0.35, 0.99);
        const roll = random();

        let status = 'absent';
        if (roll < chance) status = random() < 0.04 ? 'late' : 'present';

        attendanceDocs.push({
          student: student._id,
          course: course._id,
          date,
          status,
          markedBy: course.faculty,
        });
      });
    });
  });

  for (let index = 0; index < attendanceDocs.length; index += 5000) {
    await Attendance.insertMany(attendanceDocs.slice(index, index + 5000));
  }
  console.log(`Created ${attendanceDocs.length} attendance records`);

  const markDocs = [];

  savedStudents.forEach((student, studentIndex) => {
    const profile = profiles[studentIndex];

    courses.forEach((course) => {
      assessments.forEach(({ assessment, maxScore }) => {
        const noise = (random() - 0.5) * 0.18;
        const ratio = clamp(profile.ability + noise, 0.15, 1);
        markDocs.push({
          student: student._id,
          course: course._id,
          assessment,
          score: Math.round(ratio * maxScore),
          maxScore,
          recordedOn: new Date(new Date().getTime() - Math.floor(random() * 30) * 86400000),
        });
      });
    });
  });

  await Mark.insertMany(markDocs);
  console.log(`Created ${markDocs.length} assessment marks`);

  // Internal marks per student and course, used by the running semester sheet.
  const marksByStudent = new Map();
  markDocs.forEach((mark) => {
    const key = String(mark.student);
    if (!marksByStudent.has(key)) marksByStudent.set(key, new Map());
    const perCourse = marksByStudent.get(key);
    const courseKey = String(mark.course);
    const row = perCourse.get(courseKey) || { score: 0, maxScore: 0 };
    row.score += mark.score;
    row.maxScore += mark.maxScore;
    perCourse.set(courseKey, row);
  });

  const academicRecords = savedStudents.flatMap((student) =>
    buildAcademicRecords({
      student,
      courses,
      marksByCourse: marksByStudent.get(String(student._id)) || new Map(),
      currentSemester: 5,
      currentAcademicYear: ACADEMIC_YEAR,
    })
  );

  await AcademicRecord.insertMany(academicRecords);
  console.log(`Created ${academicRecords.length} semester academic records`);

  const today = startOfDay(new Date());
  const dayOffset = (days) => new Date(today.getTime() + days * 86400000);

  await AcademicEvent.insertMany([
    {
      title: 'Internal assessment II — Data Structures',
      kind: 'exam',
      course: courses[0]._id,
      date: dayOffset(2),
      venue: 'Block A · Hall 204',
    },
    {
      title: 'DBMS assignment submission',
      kind: 'assignment',
      course: courses[2]._id,
      date: dayOffset(4),
      venue: 'Online portal',
    },
    {
      title: 'Department seminar: Systems at scale',
      kind: 'seminar',
      course: courses[1]._id,
      date: dayOffset(7),
      venue: 'Auditorium',
    },
    {
      title: 'Software engineering project review',
      kind: 'review',
      course: courses[4]._id,
      date: dayOffset(10),
      venue: 'Lab 3',
    },
    {
      title: 'Semester 5 mid-term examinations begin',
      kind: 'exam',
      date: dayOffset(16),
      venue: 'Examination block',
    },
    {
      title: 'Founder’s Day — no classes',
      kind: 'holiday',
      date: dayOffset(21),
      venue: 'Campus',
    },
  ]);

  const activitySeed = [
    {
      actor: 'Dr. Meera Iyer',
      action: 'Published Internal 2 results for Data Structures & Algorithms',
      target: 'CS301',
      type: 'results',
      daysAgo: 1,
    },
    {
      actor: 'Admin User',
      action: 'Updated the attendance register for Operating Systems',
      target: 'CS302',
      type: 'attendance',
      daysAgo: 1,
    },
    {
      actor: 'Prof. Anil Deshmukh',
      action: 'Requested review of 6 low-attendance cases',
      target: 'Semester 5 · Section B',
      type: 'attendance',
      daysAgo: 2,
    },
    {
      actor: 'Admin User',
      action: 'Enrolled a new student into Semester 5',
      target: 'CS23-417',
      type: 'enrollment',
      daysAgo: 3,
    },
    {
      actor: 'Dr. Kavita Rao',
      action: 'Shared the revised DBMS lab schedule',
      target: 'CS303',
      type: 'course',
      daysAgo: 4,
    },
    {
      actor: 'Admin User',
      action: 'Exported the monthly attendance summary',
      target: 'November 2026',
      type: 'system',
      daysAgo: 5,
    },
    {
      actor: 'Prof. Sameer Kulkarni',
      action: 'Added marks for Computer Networks assignments',
      target: 'CS304',
      type: 'results',
      daysAgo: 6,
    },
    {
      actor: 'Admin User',
      action: 'Approved 12 elective change requests',
      target: 'Semester 5',
      type: 'enrollment',
      daysAgo: 8,
    },
    {
      actor: 'Dr. Ritu Malhotra',
      action: 'Updated the software engineering project groups',
      target: 'CS305',
      type: 'course',
      daysAgo: 9,
    },
    {
      actor: 'Admin User',
      action: 'Scheduled the Semester 5 mid-term examination',
      target: 'Academic calendar',
      type: 'system',
      daysAgo: 11,
    },
  ];

  await Activity.collection.insertMany(
    activitySeed.map(({ daysAgo, ...entry }) => ({
      ...entry,
      createdAt: new Date(new Date().getTime() - daysAgo * 86400000),
      updatedAt: new Date(new Date().getTime() - daysAgo * 86400000),
    }))
  );
  console.log(`Created ${activitySeed.length} activity entries and 6 upcoming events`);

  // ---------------------------------------------------------------------
  // Accounts, faculty records, assignments, notifications.
  // ---------------------------------------------------------------------

  const emailFor = (name) =>
    `${name
      .replace(/^(Dr\.|Prof\.)\s+/, '')
      .toLowerCase()
      .replace(/[^a-z]+/g, '.')
      .replace(/^\.|\.$/g, '')}@college.edu`;

  const facultyPlan = faculty.map((name, index) => ({
    employeeId: `FAC-${101 + index}`,
    name,
    email: emailFor(name),
    phone: `+91 9${String(800000000 + index * 1234567)}`,
    department: 'Computer Science',
    designation: index % 2 === 0 ? 'Associate Professor' : 'Assistant Professor',
    office: `Block A · ${210 + index}`,
    joinedOn: new Date('2018-07-01'),
  }));

  const facultyDocs = await Faculty.insertMany(facultyPlan);
  console.log(`Created ${facultyDocs.length} faculty records`);

  const facultyHash = await bcrypt.hash('Faculty@123', 10);
  const studentHash = await bcrypt.hash('Student@123', 10);
  const adminHash = await bcrypt.hash('Admin@123', 10);

  const demoStudent = savedStudents[0];

  const accounts = [
    {
      name: 'Admin User',
      email: 'admin@college.edu',
      passwordHash: adminHash,
      role: 'admin',
    },
    ...facultyDocs.map((member) => ({
      name: member.name,
      email: member.email,
      passwordHash: facultyHash,
      role: 'faculty',
      faculty: member._id,
    })),
    {
      name: demoStudent.name,
      email: 'student@college.edu',
      passwordHash: studentHash,
      role: 'student',
      student: demoStudent._id,
    },
    ...savedStudents.filter((student) => String(student._id) !== String(demoStudent._id)).map((student) => ({
      name: student.name,
      email: student.email,
      passwordHash: studentHash,
      role: 'student',
      student: student._id,
    })),
  ];

  const users = await User.insertMany(accounts);
  console.log(`Created ${users.length} sign-in accounts`);

  const adminUser = users[0];
  const facultyUsers = users.slice(1, 1 + facultyDocs.length);
  const facultyUserByName = new Map(
    facultyDocs.map((member, index) => [member.name, facultyUsers[index]])
  );

  const assignmentPlan = [
    { course: 0, title: 'Graph traversal implementation', due: 3, maxMarks: 20, description: 'Implement BFS and DFS on an adjacency list. Explain the complexity of each.' },
    { course: 0, title: 'Complexity analysis worksheet', due: -4, maxMarks: 20, description: 'Solve the ten recurrence relations and justify each bound.' },
    { course: 1, title: 'CPU scheduling simulation', due: 6, maxMarks: 25, description: 'Simulate FCFS, SJF and round robin for the given process table. Compare waiting times.' },
    { course: 2, title: 'Normalisation exercise', due: 2, maxMarks: 20, description: 'Normalise the supplied schema to third normal form and list the functional dependencies.' },
    { course: 2, title: 'Query optimisation report', due: -8, maxMarks: 25, description: 'Compare two execution plans for the given query and explain the difference.' },
    { course: 3, title: 'Subnetting problem set', due: 9, maxMarks: 20, description: 'Design the address plan for the four-department network in the handout.' },
    { course: 4, title: 'Sprint retrospective', due: 5, maxMarks: 15, description: 'Write a retrospective for your project team with two improvements for the next sprint.' },
    { course: 5, title: 'Proof techniques assignment', due: 12, maxMarks: 20, description: 'Prove the four statements by induction and contradiction.' },
  ];

  const assignmentDocs = await Assignment.insertMany(
    assignmentPlan.map((item) => {
      const course = courses[item.course];
      const creator = facultyUserByName.get(course.faculty);
      return {
        course: course._id,
        title: item.title,
        description: item.description,
        dueDate: dayOffset(item.due),
        maxMarks: item.maxMarks,
        createdBy: creator?._id,
        createdByName: course.faculty,
      };
    })
  );
  console.log(`Created ${assignmentDocs.length} assignments`);

  // Roughly four in five students submit each assignment. Some are graded.
  const submissionDocs = [];
  savedStudents.forEach((student, studentIndex) => {
    const ability = profiles[studentIndex].ability;
    assignmentDocs.forEach((assignment) => {
      if (random() > 0.82) return;
      const due = new Date(assignment.dueDate).getTime();
      const late = random() < 0.12;
      const submittedAt = new Date(due - (late ? -1 : 1) * Math.floor(random() * 3 + 1) * 86400000);
      const graded = due < Date.now() && random() < 0.7;
      const ratio = clamp(ability + (random() - 0.5) * 0.2, 0.2, 1);

      submissionDocs.push({
        assignment: assignment._id,
        student: student._id,
        content: `Submitted work for ${assignment.title}.`,
        submittedAt,
        late,
        status: graded ? 'graded' : 'submitted',
        ...(graded && {
          marks: Math.round(ratio * assignment.maxMarks),
          feedback:
            ratio > 0.75
              ? 'Clear work with correct reasoning. Keep this standard.'
              : ratio > 0.5
                ? 'Mostly correct. Revise the sections marked in class.'
                : 'Several steps are missing. Please attend the next tutorial.',
          gradedAt: new Date(due + 2 * 86400000),
          gradedByName: assignment.createdByName,
        }),
      });
    });
  });

  await Submission.insertMany(submissionDocs);
  console.log(`Created ${submissionDocs.length} assignment submissions`);

  const demoUser = users.find((user) => user.email === 'student@college.edu');
  const weakest = [...savedStudents]
    .map((student, index) => ({ student, ability: profiles[index].ability }))
    .sort((a, b) => a.ability - b.ability)
    .slice(0, 2);

  await Intervention.insertMany([
    {
      student: weakest[0].student._id,
      author: adminUser._id,
      authorName: faculty[0],
      area: 'Attendance',
      note: 'Missed five of the last nine Data Structures classes. Two internals below 40%.',
      recommendation: 'Weekly check-in with the advisor and a seat in the remedial batch.',
      riskBand: 'high',
    },
    {
      student: weakest[1].student._id,
      author: adminUser._id,
      authorName: faculty[2],
      area: 'Assessment',
      note: 'DBMS internal scores are close to the pass line. Lab work is complete.',
      recommendation: 'Extra practice set on normalisation before the next internal.',
      riskBand: 'medium',
    },
  ]);

  const now = new Date();
  await Notification.insertMany([
    {
      user: demoUser._id,
      title: 'New assignment: Graph traversal implementation',
      message: 'CS301 · due in three days',
      type: 'assignment',
      link: '/portal/assignments',
    },
    {
      user: demoUser._id,
      title: 'Marks published',
      message: 'Internal 2 results for Database Management Systems are available.',
      type: 'marks',
      link: '/portal',
    },
    {
      user: demoUser._id,
      title: 'Attendance check',
      message: 'Two of your courses are close to the 75% requirement.',
      type: 'attendance',
      link: '/portal/attendance',
      read: true,
    },
    {
      user: adminUser._id,
      title: 'Academic risk alert',
      message: 'The risk centre has new high-risk cases to review.',
      type: 'risk',
      link: '/risk',
    },
    {
      user: adminUser._id,
      title: 'Submissions waiting for evaluation',
      message: 'Two faculty members have ungraded submissions.',
      type: 'deadline',
      link: '/assignments',
    },
  ].map((item) => ({ ...item, createdAt: now })));

  // Sample leave history for the demo student. The open request is pending:
  // nothing in the seed approves or rejects a request by itself.
  const leaveStart = (offset) => startOfDay(dayOffset(offset));
  const demoLeave = (index) => `LV-${String(new Date().getFullYear()).slice(-2)}-${String(1000 + index)}`;

  await LeaveApplication.insertMany([
    {
      student: demoStudent._id,
      applicationId: demoLeave(1),
      leaveType: 'medical',
      startDate: leaveStart(-21),
      endDate: leaveStart(-19),
      days: 3,
      reason: 'Viral fever. The doctor advised three days of rest and a follow-up visit.',
      status: 'approved',
      reviewedByName: faculty[0],
      reviewedAt: leaveStart(-21),
      remarks: 'Medical certificate checked. Approved by the department office.',
      isSample: true,
      timeline: [
        { action: 'submitted', by: 'student', byName: demoStudent.name, at: leaveStart(-22) },
        {
          action: 'approved',
          by: 'reviewer',
          byName: faculty[0],
          at: leaveStart(-21),
          note: 'Medical certificate checked.',
        },
      ],
    },
    {
      student: demoStudent._id,
      applicationId: demoLeave(2),
      leaveType: 'personal',
      startDate: leaveStart(-9),
      endDate: leaveStart(-9),
      days: 1,
      reason: 'Family function at home. Requesting one day of personal leave.',
      status: 'rejected',
      reviewedByName: faculty[2],
      reviewedAt: leaveStart(-10),
      remarks: 'The date clashes with internal assessment II. Apply for a later date.',
      isSample: true,
      timeline: [
        { action: 'submitted', by: 'student', byName: demoStudent.name, at: leaveStart(-11) },
        {
          action: 'rejected',
          by: 'reviewer',
          byName: faculty[2],
          at: leaveStart(-10),
          note: 'Clash with a scheduled assessment.',
        },
      ],
    },
    {
      student: demoStudent._id,
      applicationId: demoLeave(3),
      leaveType: 'emergency',
      startDate: leaveStart(-31),
      endDate: leaveStart(-30),
      days: 2,
      reason: 'A family emergency needed travel out of town at short notice.',
      status: 'cancelled',
      isSample: true,
      timeline: [
        { action: 'submitted', by: 'student', byName: demoStudent.name, at: leaveStart(-32) },
        {
          action: 'cancelled',
          by: 'student',
          byName: demoStudent.name,
          at: leaveStart(-31),
          note: 'Cancelled by the student before review.',
        },
      ],
    },
    {
      student: demoStudent._id,
      applicationId: demoLeave(4),
      leaveType: 'medical',
      startDate: leaveStart(4),
      endDate: leaveStart(5),
      days: 2,
      reason: 'Scheduled dental procedure. The hospital letter is attached with this request.',
      status: 'pending',
      isSample: true,
      timeline: [
        { action: 'submitted', by: 'student', byName: demoStudent.name, at: new Date() },
      ],
    },
  ]);
  console.log('Created 4 sample leave applications for the demo student');

  console.log(`\nDemo accounts (password in brackets):`);
  console.log('  Admin    admin@college.edu (Admin@123)');
  console.log(`  Faculty  ${facultyPlan[0].email} (Faculty@123)`);
  console.log('  Student  student@college.edu (Student@123)');

  console.log('\nSeed complete.');
  await disconnectDB();
  await mongoose.disconnect().catch(() => {});
  process.exit(0);
}

seed().catch(async (error) => {
  console.error(`Seed failed: ${error.message}`);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
