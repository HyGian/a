import { Router } from 'express';
import { registerController, loginController, changePasswordController } from '../controllers/authController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/register', registerController);
router.post('/login', loginController);
router.put('/password', requireAuth, changePasswordController);

export default router;
