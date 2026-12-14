import { Router } from 'express';
import { facultySummary, studentSummary } from '../controllers/portal.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/summary', authenticate, authorize('student'), studentSummary);
router.get('/faculty-summary', authenticate, authorize('faculty'), facultySummary);

export default router;
