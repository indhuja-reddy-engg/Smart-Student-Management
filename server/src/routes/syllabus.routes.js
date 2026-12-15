import { Router } from 'express';
import {
  createSyllabus,
  deleteSyllabus,
  getSyllabus,
  listSyllabi,
  mySyllabusSummary,
  syllabusOverview,
  updateSyllabus,
  updateTopicProgress,
} from '../controllers/syllabus.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

// Students cannot use any route here: authorize rejects them with 403.
router.use(authenticate);

// Fixed paths come before /:id so they are never read as an id.
router.get('/overview', authorize('admin'), syllabusOverview);
router.get('/mine/summary', authorize('faculty'), mySyllabusSummary);

router.get('/', authorize('admin', 'faculty'), listSyllabi);
router.post('/', authorize('admin'), createSyllabus);

router.get('/:id', authorize('admin', 'faculty'), getSyllabus);
router.patch('/:id', authorize('admin'), updateSyllabus);
router.delete('/:id', authorize('admin'), deleteSyllabus);

// Only the assigned faculty member can mark a topic complete or reopen it.
router.patch('/:id/topics/:topicId/progress', authorize('faculty'), updateTopicProgress);

export default router;
