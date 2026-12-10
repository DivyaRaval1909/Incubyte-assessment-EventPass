import { Router } from 'express';
import * as eventController from '../controllers/event.controller.js';
import { authenticate, authorizeAdmin } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/', eventController.listEvents);
router.get('/search', eventController.searchEvents);

router.post('/', authorizeAdmin, eventController.createEvent);
router.put('/:id', authorizeAdmin, eventController.updateEvent);
router.delete('/:id', authorizeAdmin, eventController.deleteEvent);
router.post('/:id/add-seats', authorizeAdmin, eventController.addSeats);

export default router;
