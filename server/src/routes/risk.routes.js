import { Router } from 'express';
import {
  createIntervention,
  getRiskCentre,
  getRiskPrediction,
  getRiskStudent,
  resolveIntervention,
} from '../controllers/risk.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, authorize('admin', 'faculty'));

router.get('/', getRiskCentre);
router.patch('/interventions/:id', resolveIntervention);
router.get('/:studentId/prediction', getRiskPrediction);
router.get('/:studentId', getRiskStudent);
router.post('/:studentId/interventions', createIntervention);

export default router;
