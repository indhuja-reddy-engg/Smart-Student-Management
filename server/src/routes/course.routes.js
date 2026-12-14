import { Router } from 'express';
import { listCourses } from '../controllers/course.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, listCourses);

export default router;
