import mongoose from 'mongoose';

const submissionSchema = new mongoose.Schema(
  {
    assignment: { type: mongoose.Schema.Types.ObjectId, ref: 'Assignment', required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    content: { type: String, trim: true, default: '' },
    link: { type: String, trim: true, default: '' },
    submittedAt: { type: Date, default: Date.now },
    late: { type: Boolean, default: false },
    status: { type: String, enum: ['submitted', 'graded'], default: 'submitted' },
    marks: { type: Number, min: 0 },
    feedback: { type: String, trim: true, default: '' },
    gradedAt: { type: Date },
    gradedByName: { type: String, trim: true },
  },
  { timestamps: true }
);

// One submission per student per assignment.
submissionSchema.index({ assignment: 1, student: 1 }, { unique: true });

export default mongoose.model('Submission', submissionSchema);
