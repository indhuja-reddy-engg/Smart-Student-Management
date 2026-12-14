import mongoose from 'mongoose';

const markSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    assessment: {
      type: String,
      enum: ['Internal 1', 'Internal 2', 'Assignment', 'Semester exam'],
      required: true,
    },
    score: { type: Number, required: true, min: 0 },
    maxScore: { type: Number, required: true, min: 1 },
    recordedOn: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

markSchema.index({ student: 1, course: 1, assessment: 1 }, { unique: true });

export default mongoose.model('Mark', markSchema);
