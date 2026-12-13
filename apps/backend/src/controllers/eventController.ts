import type { NextFunction, Request, Response } from 'express';
import { eventService } from '../services/eventService.js';
import type { SearchEventsQuery } from '../validators/eventValidator.js';

export const eventController = {
  async listUpcoming(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const events = await eventService.listUpcoming();
      res.status(200).json({
        success: true,
        data: { events },
      });
    } catch (error) {
      next(error);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const event = await eventService.getById(String(req.params.id));
      res.status(200).json({
        success: true,
        data: { event },
      });
    } catch (error) {
      next(error);
    }
  },

  async search(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await eventService.search(req.query as unknown as SearchEventsQuery);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const event = await eventService.create(req.body);
      res.status(201).json({
        success: true,
        data: { event },
      });
    } catch (error) {
      next(error);
    }
  },

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const event = await eventService.update(String(req.params.id), req.body);
      res.status(200).json({
        success: true,
        data: { event },
      });
    } catch (error) {
      next(error);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await eventService.remove(String(req.params.id));
      res.status(200).json({
        success: true,
        data: { message: 'Event deleted successfully' },
      });
    } catch (error) {
      next(error);
    }
  },

  async archive(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const event = await eventService.archive(String(req.params.id));
      res.status(200).json({
        success: true,
        data: { event },
      });
    } catch (error) {
      next(error);
    }
  },

  async addSeats(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const event = await eventService.addSeats(String(req.params.id), req.body.seats);
      res.status(200).json({
        success: true,
        data: { event },
      });
    } catch (error) {
      next(error);
    }
  },
};
