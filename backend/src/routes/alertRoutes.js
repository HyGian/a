import { Router } from 'express';
import { triggerAlertController, testAlertController, latestAlertController, markAlertReadController, getAlertHashController } from '../controllers/alertController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/trigger', requireAuth, triggerAlertController);
router.post('/test', requireAuth, testAlertController);
router.get('/latest', requireAuth, latestAlertController);
router.post('/read', requireAuth, markAlertReadController);
router.get('/hash', requireAuth, getAlertHashController);

export default router;
