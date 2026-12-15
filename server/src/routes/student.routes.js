import { Router } from 'express';
import {
  createStudent,
  getStudent,
  listStudents,
  updateStudent,
  deactivateStudent,
  assignMentor,
} from '../controllers/student.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', authorize('admin', 'faculty'), listStudents);
router.post('/', authorize('admin'), createStudent);

router.patch('/:id', authorize('admin'), updateStudent);
router.patch('/:id/mentor', authorize('admin'), assignMentor);
router.patch('/:id/deactivate', authorize('admin'), deactivateStudent);

router.get('/:id', authorize('admin', 'faculty', 'student'), getStudent);

export default router;