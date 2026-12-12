import { Router } from 'express';
import { bookingController } from '../controllers/bookingController.js';
import { eventController } from '../controllers/eventController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import { bookTicketsSchema } from '../validators/bookingValidator.js';
import {
  addSeatsSchema,
  createEventSchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from '../validators/eventValidator.js';

export const eventRouter = Router();

eventRouter.use(authenticate);

eventRouter.get('/', eventController.listUpcoming);
eventRouter.get('/search', validateQuery(searchEventsQuerySchema), eventController.search);
eventRouter.get('/:id', eventController.getById);

eventRouter.post('/', authorize('ADMIN'), validateBody(createEventSchema), eventController.create);
eventRouter.put('/:id', authorize('ADMIN'), validateBody(updateEventSchema), eventController.update);
eventRouter.delete('/:id', authorize('ADMIN'), eventController.remove);
eventRouter.post(
  '/:id/add-seats',
  authorize('ADMIN'),
  validateBody(addSeatsSchema),
  eventController.addSeats,
);
eventRouter.post('/:id/book', validateBody(bookTicketsSchema), bookingController.book);
