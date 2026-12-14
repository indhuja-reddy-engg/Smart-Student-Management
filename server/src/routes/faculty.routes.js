import { Router } from 'express';
import { createFaculty, getFaculty, listFaculty } from '../controllers/faculty.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', authorize('admin', 'faculty'), listFaculty);
router.get('/:id', authorize('admin', 'faculty'), getFaculty);
router.post('/', authorize('admin'), createFaculty);

export default router;
