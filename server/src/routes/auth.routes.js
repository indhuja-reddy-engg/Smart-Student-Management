import { Router } from 'express';
import { login, me, updateStudyPreferences } from '../controllers/auth.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.post('/login', login);
router.get('/me', authenticate, me);
router.patch(
  '/me/study-preferences',
  authenticate,
  authorize('student'),
  updateStudyPreferences
);

export default router;
