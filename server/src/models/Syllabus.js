import mongoose from 'mongoose';

/**
 * One topic inside a syllabus. Faculty may only change the completion fields
 * (through the progress endpoint). The structure is owned by the admin.
 */
const topicSchema = new mongoose.Schema(
  {
    unitNumber: { type: Number, required: true, min: 1, max: 30 },
    unitTitle: { type: String, required: true, trim: true, maxlength: 160 },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, default: '', maxlength: 2000 },
    plannedDate: { type: Date, required: true },
    // Optional, in minutes.
    estimatedDuration: { type: Number, min: 1, max: 600, default: null },
    completionStatus: {
      type: String,
      enum: ['pending', 'completed'],
      default: 'pending',
    },
    completedAt: { type: Date, default: null },
    completedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Faculty', default: null },
    completedByName: { type: String, trim: true, default: '' },
    completionNote: { type: String, trim: true, default: '', maxlength: 1000 },
  },
  { timestamps: true }
);

/**
 * A teaching plan for one course, owned by one faculty member.
 * Topics store their unit number and unit title, so the API can build the
 * unit list from the same records without a second collection.
 */
const syllabusSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    faculty: { type: mongoose.Schema.Types.ObjectId, ref: 'Faculty', required: true },
    academicYear: { type: String, required: true, trim: true, maxlength: 20 },
    semester: { type: Number, required: true, min: 1, max: 8 },
    topics: {
      type: [topicSchema],
      validate: {
        validator: (list) => Array.isArray(list) && list.length > 0,
        message: 'A syllabus needs at least one topic',
      },
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

syllabusSchema.index({ faculty: 1 });
syllabusSchema.index({ course: 1 });
// One syllabus per course, faculty member, academic year and semester.
syllabusSchema.index(
  { course: 1, faculty: 1, academicYear: 1, semester: 1 },
  { unique: true }
);

export default mongoose.model('Syllabus', syllabusSchema);
