import type { NextFunction, Request, Response } from 'express';
import { adminDashboardService } from '../services/adminDashboardService.js';

export const adminDashboardController = {
  async getMetrics(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const metrics = await adminDashboardService.getMetrics();
      res.status(200).json({
        success: true,
        data: { metrics },
      });
    } catch (error) {
      next(error);
    }
  },
};
