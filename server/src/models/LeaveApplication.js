import mongoose from 'mongoose';

/**
 * One leave request from one student.
 * A request starts as "pending". It changes only when a student cancels it
 * or when a reviewer acts on it. Nothing approves a request automatically.
 */
const documentSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true },
    mimeType: { type: String, trim: true },
    size: { type: Number, min: 0 },
    data: { type: Buffer },
  },
  { _id: false }
);

const timelineSchema = new mongoose.Schema(
  {
    action: { type: String, required: true, trim: true },
    by: { type: String, trim: true },
    byName: { type: String, trim: true },
    at: { type: Date, default: Date.now },
    note: { type: String, trim: true },
  },
  { _id: false }
);

const leaveApplicationSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    applicationId: { type: String, required: true, unique: true, trim: true },
    leaveType: {
      type: String,
      enum: ['medical', 'personal', 'emergency', 'other'],
      required: true,
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    days: { type: Number, required: true, min: 1 },
    reason: { type: String, required: true, trim: true, maxlength: 1000 },
    document: { type: documentSchema, default: undefined },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'cancelled'],
      default: 'pending',
      index: true,
    },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedByName: { type: String, trim: true },
    reviewedAt: { type: Date },
    remarks: { type: String, trim: true, maxlength: 1000 },
    timeline: [timelineSchema],
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

leaveApplicationSchema.index({ student: 1, createdAt: -1 });
leaveApplicationSchema.index({ student: 1, startDate: 1, endDate: 1 });

export default mongoose.model('LeaveApplication', leaveApplicationSchema);
