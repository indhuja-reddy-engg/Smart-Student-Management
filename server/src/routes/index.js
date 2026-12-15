import { Router } from 'express';
import healthRoutes from './health.routes.js';
import authRoutes from './auth.routes.js';
import studentRoutes from './student.routes.js';
import courseRoutes from './course.routes.js';
import attendanceRoutes from './attendance.routes.js';
import performanceRoutes from './performance.routes.js';
import activityRoutes from './activity.routes.js';
import statusRoutes from './status.routes.js';
import facultyRoutes from './faculty.routes.js';
import assignmentRoutes from './assignment.routes.js';
import riskRoutes from './risk.routes.js';
import meRoutes from './me.routes.js';
import plannerRoutes from './planner.routes.js';
import aiRoutes from './ai.routes.js';
import notificationRoutes from './notification.routes.js';
import reportRoutes from './report.routes.js';
import calendarRoutes from './calendar.routes.js';
import syllabusRoutes from './syllabus.routes.js';
import leaveRoutes from './leave.routes.js';
import { getDashboard } from '../controllers/dashboard.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

/**
 * One router for every /api route.
 * /health and /auth/login are the only routes a signed-out visitor can call.
 */
const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);

router.get('/dashboard', authenticate, authorize('admin'), getDashboard);
router.use('/me', meRoutes);
router.use('/students', studentRoutes);
router.use('/faculty', facultyRoutes);
router.use('/courses', courseRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/performance', performanceRoutes);
router.use('/assignments', assignmentRoutes);
router.use('/risk', riskRoutes);
router.use('/planner', plannerRoutes);
router.use('/ai', aiRoutes);
router.use('/notifications', notificationRoutes);
router.use('/reports', reportRoutes);
router.use('/calendar', calendarRoutes);
router.use('/syllabus', syllabusRoutes);
router.use('/leave', leaveRoutes);
router.use('/activity', activityRoutes);
router.use('/status', statusRoutes);

export default router;
