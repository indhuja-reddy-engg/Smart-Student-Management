import { Router } from 'express';
import {
  callback,
  disconnect,
  getAuthUrl,
  getStatus,
  sync,
} from '../controllers/calendar.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

// Google redirects the browser here; the signed state is the authorization.
router.get('/callback', callback);

router.use(authenticate, authorize('student'));

router.get('/', getStatus);
router.get('/auth-url', getAuthUrl);
router.post('/sync', sync);
router.delete('/', disconnect);

export default router;
