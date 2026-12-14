import { Router } from 'express';
import {
  createAssignment,
  deleteAssignment,
  gradeSubmission,
  listAssignments,
  listSubmissions,
  submitAssignment,
  updateAssignment,
} from '../controllers/assignment.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', listAssignments);
router.post('/', authorize('admin', 'faculty'), createAssignment);
router.get('/:id/submissions', authorize('admin', 'faculty'), listSubmissions);
router.post('/:id/submit', authorize('student'), submitAssignment);
router.patch(
  '/:id/submissions/:submissionId',
  authorize('admin', 'faculty'),
  gradeSubmission
);
router.patch('/:id', authorize('admin', 'faculty'), updateAssignment);
router.delete('/:id', authorize('admin', 'faculty'), deleteAssignment);

export default router;
