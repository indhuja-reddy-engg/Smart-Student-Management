import mongoose from 'mongoose';

const activitySchema = new mongoose.Schema(
  {
    actor: { type: String, required: true, trim: true },
    action: { type: String, required: true, trim: true },
    target: { type: String, trim: true },
    type: {
      type: String,
      enum: ['enrollment', 'attendance', 'results', 'course', 'system'],
      default: 'system',
    },
  },
  { timestamps: true }
);

activitySchema.index({ createdAt: -1 });

export default mongoose.model('Activity', activitySchema);
