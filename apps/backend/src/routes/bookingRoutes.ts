import { Router } from 'express';
import { bookingController } from '../controllers/bookingController.js';
import { authenticate } from '../middleware/auth.js';

export const bookingRouter = Router();

bookingRouter.use(authenticate);

bookingRouter.get('/me', bookingController.listMine);
bookingRouter.post('/:id/cancel', bookingController.cancel);
