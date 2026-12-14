import mongoose from 'mongoose';

const facultySchema = new mongoose.Schema(
  {
    employeeId: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    department: { type: String, default: 'Computer Science', trim: true },
    designation: { type: String, default: 'Assistant Professor', trim: true },
    office: { type: String, trim: true },
    joinedOn: { type: Date, default: Date.now },
    status: { type: String, enum: ['active', 'on leave'], default: 'active' },
  },
  { timestamps: true }
);

export default mongoose.model('Faculty', facultySchema);
