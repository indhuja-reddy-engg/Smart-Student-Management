import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema(
  {
    date: { type: String, required: true }, // YYYY-MM-DD, campus timezone
    start: { type: Number, required: true, min: 0, max: 23 }, // hour of day
    minutes: { type: Number, required: true, min: 15, max: 180 },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course' },
    courseCode: { type: String, trim: true },
    title: { type: String, required: true, trim: true },
    reason: { type: String, trim: true },
    done: { type: Boolean, default: false },
  },
  { _id: true }
);

const studyPlanSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    weekStart: { type: String, required: true }, // YYYY-MM-DD, Monday
    approved: { type: Boolean, default: false },
    generatedBy: { type: String, default: 'rules' },
    sessions: [sessionSchema],
  },
  { timestamps: true }
);

studyPlanSchema.index({ student: 1, weekStart: -1 }, { unique: true });

export default mongoose.model('StudyPlan', studyPlanSchema);
