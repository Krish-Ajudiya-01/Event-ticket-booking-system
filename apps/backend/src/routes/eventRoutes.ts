import { Router } from 'express';
import { bookingController } from '../controllers/bookingController.js';
import { eventController } from '../controllers/eventController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.js';
import { bookTicketsSchema } from '../validators/bookingValidator.js';
import {
  addSeatsSchema,
  createEventSchema,
  idParamSchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from '../validators/eventValidator.js';

export const eventRouter = Router();

eventRouter.use(authenticate);

eventRouter.get('/', eventController.listUpcoming);
eventRouter.get('/search', validateQuery(searchEventsQuerySchema), eventController.search);
eventRouter.get('/:id', validateParams(idParamSchema), eventController.getById);

eventRouter.post('/', authorize('ADMIN'), validateBody(createEventSchema), eventController.create);
eventRouter.put(
  '/:id',
  authorize('ADMIN'),
  validateParams(idParamSchema),
  validateBody(updateEventSchema),
  eventController.update,
);
eventRouter.delete(
  '/:id',
  authorize('ADMIN'),
  validateParams(idParamSchema),
  eventController.remove,
);
eventRouter.post(
  '/:id/archive',
  authorize('ADMIN'),
  validateParams(idParamSchema),
  eventController.archive,
);
eventRouter.post(
  '/:id/add-seats',
  authorize('ADMIN'),
  validateParams(idParamSchema),
  validateBody(addSeatsSchema),
  eventController.addSeats,
);
eventRouter.post(
  '/:id/book',
  validateParams(idParamSchema),
  validateBody(bookTicketsSchema),
  bookingController.book,
);
