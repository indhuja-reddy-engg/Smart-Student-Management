import mongoose from 'mongoose';

/**
 * A faculty note on a student: what is going wrong and what was recommended.
 * Stored so the 360-degree profile can show real feedback, not generated text.
 */
const interventionSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    authorName: { type: String, required: true, trim: true },
    area: { type: String, required: true, trim: true },
    note: { type: String, required: true, trim: true },
    recommendation: { type: String, trim: true, default: '' },
    riskBand: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    resolved: { type: Boolean, default: false },
  },
  { timestamps: true }
);

interventionSchema.index({ student: 1, createdAt: -1 });

export default mongoose.model('Intervention', interventionSchema);
