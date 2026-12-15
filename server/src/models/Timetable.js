import mongoose from 'mongoose';

/**
 * One published weekly timetable for one class group:
 * department + semester + section + academic year.
 * An admin or faculty page can later write the same shape; students only read
 * the document that matches their own record, and only when it is published.
 */
const periodSchema = new mongoose.Schema(
  {
    index: { type: Number, required: true, min: 1 },
    start: { type: String, required: true, trim: true },
    end: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const breakSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    start: { type: String, required: true, trim: true },
    end: { type: String, required: true, trim: true },
    day: { type: Number, min: 1, max: 6 },
  },
  { _id: false }
);

const slotSchema = new mongoose.Schema(
  {
    day: { type: Number, required: true, min: 1, max: 6 },
    period: { type: Number, required: true, min: 1 },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    faculty: { type: String, trim: true },
    room: { type: String, trim: true },
    kind: { type: String, enum: ['theory', 'lab', 'tutorial'], default: 'theory' },
    cancelled: { type: Boolean, default: false },
    note: { type: String, trim: true },
  },
  { _id: false }
);

const timetableSchema = new mongoose.Schema(
  {
    academicYear: { type: String, required: true, trim: true },
    semester: { type: Number, required: true, min: 1, max: 8 },
    department: { type: String, required: true, trim: true },
    section: { type: String, required: true, trim: true, uppercase: true },
    status: { type: String, enum: ['draft', 'published'], default: 'draft' },
    periods: [periodSchema],
    breaks: [breakSchema],
    slots: [slotSchema],
    publishedAt: { type: Date },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

timetableSchema.index(
  { academicYear: 1, department: 1, semester: 1, section: 1 },
  { unique: true }
);
timetableSchema.index({ department: 1, semester: 1, section: 1, status: 1 });

export default mongoose.model('Timetable', timetableSchema);
