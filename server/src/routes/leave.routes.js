import { Router } from 'express';
import { reviewLeaveApplication } from '../controllers/leave.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

/**
 * Reviewer routes for the academic office. Admin only.
 * The student pages never call these: a request stays pending until a reviewer
 * acts on it here.
 */
router.patch('/:id', authenticate, authorize('admin'), reviewLeaveApplication);

export default router;
