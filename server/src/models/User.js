import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

/**
 * One account for every person who signs in.
 * The role is stored here and checked on the server for every request.
 * A student account points at its Student record, a faculty account at its
 * Faculty record, so a person can never read another person's data.
 */
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['admin', 'faculty', 'student'], required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student' },
    faculty: { type: mongoose.Schema.Types.ObjectId, ref: 'Faculty' },
    status: { type: String, enum: ['active', 'disabled'], default: 'active' },
    lastLoginAt: { type: Date },
    // Used by the study planner to fit sessions into a real day.
    studyPreferences: {
      startHour: { type: Number, min: 5, max: 22, default: 17 },
      endHour: { type: Number, min: 6, max: 23, default: 21 },
      sessionMinutes: { type: Number, min: 20, max: 120, default: 45 },
      maxSessionsPerDay: { type: Number, min: 1, max: 6, default: 2 },
    },
  },
  { timestamps: true }
);

userSchema.index({ role: 1 });

userSchema.methods.setPassword = async function setPassword(plain) {
  this.passwordHash = await bcrypt.hash(plain, 10);
};

userSchema.methods.checkPassword = function checkPassword(plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

/** Never let the hash leave the server, even by accident. */
userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.passwordHash;
    return ret;
  },
});

export default mongoose.model('User', userSchema);
