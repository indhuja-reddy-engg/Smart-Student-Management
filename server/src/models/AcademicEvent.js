import mongoose from 'mongoose';

const academicEventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    kind: {
      type: String,
      enum: ['exam', 'assignment', 'seminar', 'holiday', 'review'],
      default: 'review',
    },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course' },
    date: { type: Date, required: true },
    venue: { type: String, trim: true },
  },
  { timestamps: true }
);

academicEventSchema.index({ date: 1 });

export default mongoose.model('AcademicEvent', academicEventSchema);
