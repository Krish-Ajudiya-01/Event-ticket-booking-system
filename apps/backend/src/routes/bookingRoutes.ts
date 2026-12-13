import { Router } from 'express';
import { bookingController } from '../controllers/bookingController.js';
import { authenticate } from '../middleware/auth.js';
import { validateParams } from '../middleware/validate.js';
import { idParamSchema } from '../validators/eventValidator.js';

export const bookingRouter = Router();

bookingRouter.use(authenticate);

bookingRouter.get('/me', bookingController.listMine);
bookingRouter.post('/:id/cancel', validateParams(idParamSchema), bookingController.cancel);
