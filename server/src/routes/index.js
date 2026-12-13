import { Router } from 'express';
import healthRoutes from './health.routes.js';

/**
 * One router for every /api route.
 * New feature routers go here, for example:
 *   router.use('/students', studentRoutes);
 */
const router = Router();

router.use('/health', healthRoutes);

export default router;
