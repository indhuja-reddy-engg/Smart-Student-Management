import { Router } from 'express';
import { getStatus } from '../controllers/status.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, authorize('admin'), getStatus);

export default router;
