import { Router } from 'express';
import { adminDashboardController } from '../controllers/adminDashboardController.js';
import { authenticate, authorize } from '../middleware/auth.js';

export const adminRouter = Router();

adminRouter.use(authenticate, authorize('ADMIN'));
adminRouter.get('/dashboard', adminDashboardController.getMetrics);
