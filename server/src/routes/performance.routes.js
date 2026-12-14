import { Router } from 'express';
import { getPerformance } from '../controllers/performance.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, authorize('admin', 'faculty'), getPerformance);

export default router;
