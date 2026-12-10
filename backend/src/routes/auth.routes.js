import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { createRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();
const authLimiter = createRateLimiter({ windowMs: 15 * 60_000, max: 50, prefix: 'rl:auth:' });

router.post('/register', authLimiter, authController.register);
router.post('/login', authLimiter, authController.login);
router.get('/me', authenticate, authController.getMe);

export default router;
