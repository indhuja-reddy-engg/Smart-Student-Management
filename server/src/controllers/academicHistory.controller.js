import { buildTextPdf } from '../services/pdf.service.js';
import { loadAcademicHistory } from '../services/academicHistory.service.js';

const label = (value) => (value === null || value === undefined ? '-' : String(value));
const percent = (value) => (value === null || value === undefined ? '-' : `${value}%`);

/** GET /api/me/academic-history - the student's own semester sheets. */
export async function myAcademicHistory(req, res) {
  const studentId = req.user.student?._id;

  if (!studentId) {
    return res
      .status(403)
      .json({ success: false, message: 'This account is not linked to a student record' });
  }

  const data = await loadAcademicHistory(studentId);

  if (!data) {
    return res.status(404).json({ success: false, message: 'Student record not found' });
  }

  res.json({ success: true, data });
}

/** POST-less download: GET /api/me/academic-history/pdf */
export async function myAcademicHistoryPdf(req, res) {
  const studentId = req.user.student?._id;

  if (!studentId) {
    return res
      .status(403)
      .json({ success: false, message: 'This account is not linked to a student record' });
  }

  const data = await loadAcademicHistory(studentId);

  if (!data) {
    return res.status(404).json({ success: false, message: 'Student record not found' });
  }

  const { student, meta, semesters } = data;
  const lines = [
    { text: 'Smart Student Management System', size: 9, gap: 2 },
    { text: 'Academic record', size: 20, bold: true, gap: 8 },
    { rule: true },
    { text: `Name: ${student.name}`, size: 11, gap: 2 },
    { text: `Student ID: ${student.rollNumber}`, size: 11, gap: 2 },
    { text: `Programme: ${student.program} - ${student.department}`, size: 11, gap: 2 },
    {
      text: `Academic year: ${student.academicYear || meta.currentAcademicYear}   Semester: ${student.semester}`,
      size: 11,
      gap: 2,
    },
    {
      text: `Overall CGPA: ${label(meta.cgpa)}   Credits earned: ${meta.creditsEarned} of ${meta.creditsTotal}   Progress: ${percent(meta.progressPct)}`,
      size: 11,
      gap: 2,
    },
    { text: `Active backlogs: ${meta.activeBacklogs}   Cleared backlogs: ${meta.clearedBacklogs}`, size: 11, gap: 10 },
  ];

  semesters.forEach((semester) => {
    lines.push({ rule: true });
    lines.push({
      text: `Semester ${semester.semester} - ${semester.academicYear}   SGPA: ${label(semester.sgpa)}   Credits: ${semester.creditsEarned}/${semester.creditsTotal}   Result: ${semester.result}`,
      size: 11,
      bold: true,
      gap: 4,
    });
    lines.push({
      text: 'Code     Subject                                Int      Ext      Total    Grade  Cr  Status',
      size: 9,
      gap: 2,
    });

    semester.subjects.forEach((subject) => {
      const title = subject.title.length > 35 ? `${subject.title.slice(0, 34)}.` : subject.title.padEnd(35, ' ');
      const internal =
        subject.internal === null ? '-' : `${subject.internal}/${subject.internalMax}`;
      const external =
        subject.external === null ? '-' : `${subject.external}/${subject.externalMax}`;

      lines.push({
        text: `${subject.code.padEnd(9, ' ')}${title} ${String(internal).padEnd(9, ' ')}${String(
          external
        ).padEnd(9, ' ')}${String(label(subject.total)).padEnd(9, ' ')}${String(subject.grade || '-').padEnd(
          7,
          ' '
        )}${String(subject.credits).padEnd(4, ' ')}${subject.status}`,
        size: 8.5,
        gap: 1.5,
      });
    });
  });

  if (student.achievements?.length) {
    lines.push({ rule: true });
    lines.push({ text: 'Achievements', size: 11, bold: true, gap: 3 });
    student.achievements.forEach((item) => {
      lines.push({ text: `- ${item.title} (${item.category || 'Achievement'})`, size: 9, gap: 1.5 });
    });
  }

  lines.push({ rule: true });
  lines.push({
    text: meta.isSample
      ? 'This record contains sample data for the demo. Replace it with the official result sheets when they are available.'
      : 'Generated from the stored academic records.',
    size: 8.5,
    gap: 2,
  });

  const pdf = buildTextPdf(lines);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="academic-history-${String(student.rollNumber || 'student').replace(/[^A-Za-z0-9-]/g, '')}.pdf"`
  );
  res.send(pdf);
}
