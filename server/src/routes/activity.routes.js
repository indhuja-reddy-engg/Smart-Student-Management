import { Router } from 'express';
import { listActivity } from '../controllers/activity.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, authorize('admin'), listActivity);

export default router;
