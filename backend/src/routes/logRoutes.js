import { Router } from 'express';
import { listLogsController, getAttackStatsController, getTopIPsController, getHistoryController, syncLogsController } from '../controllers/logController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/logs', requireAuth, listLogsController);
router.get('/stats', requireAuth, getAttackStatsController);
router.get('/top-ips', requireAuth, getTopIPsController);
router.get('/history', requireAuth, getHistoryController);
router.post('/sync', requireAuth, syncLogsController);

export default router;
