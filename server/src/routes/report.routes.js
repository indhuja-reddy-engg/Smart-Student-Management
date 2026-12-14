import { Router } from 'express';
import { downloadReport } from '../controllers/report.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/:type', authenticate, authorize('admin', 'faculty'), downloadReport);

export default router;
