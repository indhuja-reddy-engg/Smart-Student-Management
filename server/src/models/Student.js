import mongoose from 'mongoose';

const achievementSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true },
    category: { type: String, trim: true },
    awardedOn: { type: Date },
    description: { type: String, trim: true },
  },
  { _id: false }
);

const studentSchema = new mongoose.Schema(
  {
    rollNumber: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    program: { type: String, default: 'B.Tech', trim: true },
    department: { type: String, default: 'Computer Science', trim: true },
    semester: { type: Number, min: 1, max: 8 },
    section: { type: String, trim: true },
    batch: { type: String, trim: true },
    academicYear: { type: String, trim: true },
    advisor: { type: String, trim: true },
    mentor: {type: mongoose.Schema.Types.ObjectId,ref: 'Faculty',default: null,},
    status: {
  type: String,
  enum: ['active', 'on leave', 'graduated', 'inactive'],default: 'active',},
    courses: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Course' }],
    achievements: [achievementSchema],
    joinedOn: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

studentSchema.index({ name: 'text', rollNumber: 'text' });

export default mongoose.model('Student', studentSchema);
