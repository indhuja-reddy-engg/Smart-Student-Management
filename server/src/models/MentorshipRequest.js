import mongoose from 'mongoose';

const mentorshipRequestSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
    },
    mentor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Faculty',
      required: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    preferredDate: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected', 'completed'],
      default: 'pending',
    },
    responseNote: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

mentorshipRequestSchema.index({ mentor: 1, status: 1 });
mentorshipRequestSchema.index({ student: 1, createdAt: -1 });

export default mongoose.model(
  'MentorshipRequest',
  mentorshipRequestSchema
);
