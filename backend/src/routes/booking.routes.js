import { Router } from 'express';
import * as bookingController from '../controllers/booking.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/me', bookingController.getMyBookings);
router.post('/:id/cancel', bookingController.cancelBooking);

export default router;
