import mongoose from 'mongoose';

const courseSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    title: { type: String, required: true, trim: true },
    faculty: { type: String, required: true, trim: true },
    department: { type: String, default: 'Computer Science', trim: true },
    credits: { type: Number, required: true, min: 1, max: 8 },
    semester: { type: Number, required: true, min: 1, max: 8 },
  },
  { timestamps: true }
);

export default mongoose.model('Course', courseSchema);
