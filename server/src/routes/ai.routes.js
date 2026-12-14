import { Router } from 'express';
import { chat } from '../controllers/ai.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.post('/chat', authenticate, authorize('student'), chat);

export default router;
