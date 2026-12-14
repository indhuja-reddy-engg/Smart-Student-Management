import { Router } from 'express';
import {
  createStudent,
  getStudent,
  listStudents,
} from '../controllers/student.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', authorize('admin', 'faculty'), listStudents);
router.post('/', authorize('admin'), createStudent);
// A student may open only their own record; the controller checks ownership.
router.get('/:id', authorize('admin', 'faculty', 'student'), getStudent);

export default router;
