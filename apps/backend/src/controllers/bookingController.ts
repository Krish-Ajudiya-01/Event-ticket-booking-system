import type { NextFunction, Request, Response } from 'express';
import { bookingService } from '../services/bookingService.js';

export const bookingController = {
  async book(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const booking = await bookingService.bookTickets(
        req.user!.id,
        String(req.params.id),
        req.body.tickets,
      );
      res.status(201).json({
        success: true,
        data: { booking },
      });
    } catch (error) {
      next(error);
    }
  },

  async listMine(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const bookings = await bookingService.getUserBookings(req.user!.id);
      res.status(200).json({
        success: true,
        data: { bookings },
      });
    } catch (error) {
      next(error);
    }
  },

  async cancel(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const booking = await bookingService.cancelBooking(String(req.params.id), req.user!.id);
      res.status(200).json({
        success: true,
        data: { booking },
      });
    } catch (error) {
      next(error);
    }
  },
};
