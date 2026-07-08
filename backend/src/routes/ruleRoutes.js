import { Router } from 'express';
import {
  listRulesController, getRuleController, createRuleController,
  updateRuleController, toggleRuleController, deleteRuleController,
  flushRulesController, iptablesListController, listHistoryController
} from '../controllers/ruleController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', requireAuth, listRulesController);
router.get('/iptables', requireAuth, iptablesListController);
router.get('/history', requireAuth, listHistoryController);
router.get('/:id', requireAuth, getRuleController);
router.post('/', requireAuth, createRuleController);
router.put('/:id', requireAuth, updateRuleController);
router.patch('/:id/status', requireAuth, toggleRuleController);
router.delete('/:id', requireAuth, deleteRuleController);
router.post('/flush', requireAuth, flushRulesController);

export default router;
