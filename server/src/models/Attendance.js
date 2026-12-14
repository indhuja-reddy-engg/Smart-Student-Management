import mongoose from 'mongoose';

const attendanceSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    date: { type: Date, required: true },
    status: { type: String, enum: ['present', 'late', 'absent'], default: 'present' },
    markedBy: { type: String, default: 'Admin User' },
  },
  { timestamps: true }
);

// One record per student, course and day.
attendanceSchema.index({ student: 1, course: 1, date: 1 }, { unique: true });
attendanceSchema.index({ course: 1, date: -1 });

export default mongoose.model('Attendance', attendanceSchema);
