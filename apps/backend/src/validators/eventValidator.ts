import { z } from 'zod';

export const createEventSchema = z.object({
  eventCode: z.string().trim().min(2, 'Event code is required').max(64),
  name: z.string().trim().min(2, 'Event name is required').max(200),
  description: z.string().trim().max(2000).optional(),
  venue: z.string().trim().min(2, 'Venue is required').max(200),
  category: z.string().trim().min(2, 'Category is required').max(80),
  imageUrl: z.string().trim().url('Invalid image URL').max(500).optional().or(z.literal('')),
  startsAt: z.coerce.date(),
  ticketPrice: z.coerce.number().nonnegative('Ticket price cannot be negative'),
  seatsAvailable: z.coerce
    .number()
    .int('Seats must be an integer')
    .nonnegative('Seats cannot be negative'),
});

export const updateEventSchema = createEventSchema.partial();

export const addSeatsSchema = z.object({
  seats: z
    .number({ invalid_type_error: 'Seats must be a whole number' })
    .int('Seats must be a whole number')
    .min(1, 'Seats to add must be at least 1'),
});

export const idParamSchema = z.object({
  id: z.string().uuid('ID must be a valid UUID'),
});

export const searchEventsQuerySchema = z.object({
  name: z.string().trim().optional(),
  venue: z.string().trim().optional(),
  category: z.string().trim().optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
  sortBy: z.enum(['startsAt', 'ticketPrice', 'name', 'seatsAvailable']).default('startsAt'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
export type SearchEventsQuery = z.infer<typeof searchEventsQuerySchema>;
