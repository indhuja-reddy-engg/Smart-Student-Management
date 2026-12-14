import { Router } from 'express';
import {
  approvePlan,
  deleteSession,
  generatePlan,
  getPlan,
  updateSession,
} from '../controllers/planner.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, authorize('student'));

router.get('/', getPlan);
router.post('/generate', generatePlan);
router.patch('/approve', approvePlan);
router.patch('/sessions/:sessionId', updateSession);
router.delete('/sessions/:sessionId', deleteSession);

export default router;
