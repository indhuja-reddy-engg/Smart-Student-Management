import { Router } from 'express';
import {
  courseAttendance,
  getRoster,
  markAttendance,
  monthlyAttendance,
  shortageCalculator,
} from '../controllers/attendance.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/courses', authorize('admin', 'faculty'), courseAttendance);
router.get('/roster', authorize('admin', 'faculty'), getRoster);
router.post('/', authorize('admin', 'faculty'), markAttendance);
router.get('/monthly', authorize('admin', 'faculty', 'student'), monthlyAttendance);
router.get('/shortage', authorize('admin', 'faculty', 'student'), shortageCalculator);

export default router;
