import { Router } from 'express';
import * as eventController from '../controllers/event.controller.js';
import * as bookingController from '../controllers/booking.controller.js';
import { authenticate, authorizeAdmin, authorizeUserOnly } from '../middleware/auth.middleware.js';
import { createRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();
const bookingLimiter = createRateLimiter({ windowMs: 60_000, max: 20, prefix: 'rl:book:' });

router.use(authenticate);

router.get('/', eventController.listEvents);
router.get('/search', eventController.searchEvents);
router.get('/:id/occupied-seats', bookingController.getOccupiedSeats);

router.post('/', authorizeAdmin, eventController.createEvent);
router.put('/:id', authorizeAdmin, eventController.updateEvent);
router.delete('/:id', authorizeAdmin, eventController.deleteEvent);
router.post('/:id/book', authorizeUserOnly, bookingLimiter, bookingController.bookEvent);
router.post('/:id/hold', authorizeUserOnly, bookingLimiter, bookingController.holdSeats);
router.post('/:id/add-seats', authorizeAdmin, eventController.addSeats);

export default router;
