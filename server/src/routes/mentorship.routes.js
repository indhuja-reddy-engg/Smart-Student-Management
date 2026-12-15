import { Router } from 'express';

import {
  listMyMentees,
  getMyMentor,
  addMenteeNote,
  resolveMenteeNote,
  createMeetingRequest,
  listMeetingRequests,
  updateMeetingRequest,
  listMyMeetingRequests,
} from '../controllers/mentorship.controller.js';

import {
  authenticate,
  authorize,
} from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

// Faculty mentorship
router.get('/mentees', authorize('faculty'), listMyMentees);

router.post(
  '/mentees/:studentId/notes',
  authorize('faculty'),
  addMenteeNote
);

router.patch(
  '/notes/:noteId/resolve',
  authorize('faculty'),
  resolveMenteeNote
);

// Student mentor details
router.get('/my-mentor', authorize('student'), getMyMentor);

// Meeting requests
router.post(
  '/requests',
  authorize('student'),
  createMeetingRequest
);

router.get(
  '/requests/mine',
  authorize('student'),
  listMyMeetingRequests
);

router.get(
  '/requests',
  authorize('faculty', 'admin'),
  listMeetingRequests
);

router.patch(
  '/requests/:requestId',
  authorize('faculty', 'admin'),
  updateMeetingRequest
);

export default router;
