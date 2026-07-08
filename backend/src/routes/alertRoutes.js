import { Router } from 'express';
import { triggerAlertController, testAlertController, latestAlertController } from '../controllers/alertController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/trigger', requireAuth, triggerAlertController);
router.post('/test', requireAuth, testAlertController);
router.get('/latest', requireAuth, latestAlertController);

export default router;
