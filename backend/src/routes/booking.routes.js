import { Router } from 'express';
import * as bookingController from '../controllers/booking.controller.js';
import { authenticate, authorizeUserOnly } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/me', bookingController.getMyBookings);
router.post('/confirm-payment', authorizeUserOnly, bookingController.confirmPayment);
router.post('/hold/:holdId/release', authorizeUserOnly, bookingController.releaseHold);
router.post('/:id/cancel', bookingController.cancelBooking);

export default router;
