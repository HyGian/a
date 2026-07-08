import { Router } from 'express';
import { registerAgentController, syncRulesController, receiveLogsController, heartbeatController } from '../controllers/clientController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/register', requireAuth, registerAgentController);
router.get('/sync-rules', requireAuth, syncRulesController);
router.post('/logs', requireAuth, receiveLogsController);
router.post('/heartbeat', requireAuth, heartbeatController);

export default router;
