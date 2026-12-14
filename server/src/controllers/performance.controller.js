import Course from '../models/Course.js';
import Mark from '../models/Mark.js';
import Student from '../models/Student.js';
import { studentSignals } from '../services/academics.service.js';
import { average, scoreBands } from '../utils/academic.js';

/** Academic performance by course, score band and student. */
export async function getPerformance(req, res) {
  const [courses, courseMarks, signals] = await Promise.all([
    Course.find().sort({ code: 1 }).lean(),
    Mark.aggregate([
      {
        $group: {
          _id: '$course',
          average: { $avg: { $multiply: [{ $divide: ['$score', '$maxScore'] }, 100] } },
          assessments: { $sum: 1 },
          highest: { $max: { $multiply: [{ $divide: ['$score', '$maxScore'] }, 100] } },
        },
      },
    ]),
    studentSignals(),
  ]);

  const marksMap = new Map(courseMarks.map((row) => [String(row._id), row]));

  const courseSummary = courses.map((course) => {
    const row = marksMap.get(String(course._id)) || {
      average: 0,
      assessments: 0,
      highest: 0,
    };
    return {
      id: course._id,
      code: course.code,
      title: course.title,
      faculty: course.faculty,
      credits: course.credits,
      averageScore: Math.round((row.average || 0) * 10) / 10,
      highestScore: Math.round((row.highest || 0) * 10) / 10,
      assessments: row.assessments,
    };
  });

  const values = [...signals.entries()];

  const bands = scoreBands.map((band) => ({
    label: band.label,
    count: values.filter(
      ([, value]) => value.averageScore >= band.min && value.averageScore < band.max
    ).length,
  }));

  const topIds = values
    .sort((a, b) => b[1].averageScore - a[1].averageScore)
    .slice(0, 8)
    .map(([id]) => id);

  const topDocs = await Student.find({ _id: { $in: topIds } })
    .select('name rollNumber section')
    .lean();

  const topStudents = topDocs
    .map((student) => ({
      id: student._id,
      name: student.name,
      rollNumber: student.rollNumber,
      section: student.section,
      ...signals.get(String(student._id)),
    }))
    .sort((a, b) => b.averageScore - a.averageScore);

  res.json({
    success: true,
    data: {
      courses: courseSummary,
      bands,
      topStudents,
      overallAverage: average(courseSummary.map((course) => course.averageScore)),
      totalAssessments: courseSummary.reduce((sum, course) => sum + course.assessments, 0),
    },
  });
}
