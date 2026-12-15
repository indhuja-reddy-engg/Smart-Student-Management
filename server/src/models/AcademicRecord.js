import mongoose from 'mongoose';

/**
 * One semester result sheet for one student.
 * Subject rows keep the recorded marks, grade and credits. The SGPA and CGPA
 * are calculated from these rows in the service, so no screen can invent them.
 */
const subjectSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, trim: true, uppercase: true },
    title: { type: String, required: true, trim: true },
    credits: { type: Number, required: true, min: 0, max: 8 },
    internal: { type: Number, min: 0, default: null },
    internalMax: { type: Number, min: 1, default: null },
    external: { type: Number, min: 0, default: null },
    externalMax: { type: Number, min: 1, default: null },
    total: { type: Number, min: 0, default: null },
    maxTotal: { type: Number, min: 1, default: 100 },
    grade: { type: String, trim: true, default: null },
    gradePoints: { type: Number, min: 0, max: 10, default: null },
    status: {
      type: String,
      enum: ['pass', 'fail', 'in progress'],
      default: 'in progress',
    },
    attempts: { type: Number, min: 1, default: 1 },
    wasBacklog: { type: Boolean, default: false },
    cleared: { type: Boolean, default: false },
    clearedIn: { type: Number, min: 1, max: 8, default: null },
  },
  { _id: false }
);

const academicRecordSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    semester: { type: Number, required: true, min: 1, max: 8 },
    academicYear: { type: String, required: true, trim: true },
    subjects: [subjectSchema],
    status: { type: String, enum: ['published', 'in progress'], default: 'published' },
    publishedAt: { type: Date },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

academicRecordSchema.index({ student: 1, semester: 1 }, { unique: true });

export default mongoose.model('AcademicRecord', academicRecordSchema);
