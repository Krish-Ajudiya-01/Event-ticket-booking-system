import type { Event } from '@prisma/client';
import { eventRepository } from '../repositories/eventRepository.js';
import { ConflictError, NotFoundError } from '../utils/errors.js';
import type {
  CreateEventInput,
  SearchEventsQuery,
  UpdateEventInput,
} from '../validators/eventValidator.js';

export const eventService = {
  async listUpcoming(): Promise<Event[]> {
    return eventRepository.findUpcoming();
  },

  async getById(id: string): Promise<Event> {
    const event = await eventRepository.findById(id);
    if (!event || event.archivedAt) {
      throw new NotFoundError('Event not found');
    }
    return event;
  },

  async search(query: SearchEventsQuery) {
    const { events, total } = await eventRepository.search(query);
    return {
      events,
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.ceil(total / query.limit) || 1,
      },
    };
  },

  async create(input: CreateEventInput): Promise<Event> {
    const existing = await eventRepository.findByEventCode(input.eventCode);
    if (existing) {
      throw new ConflictError(`Event code "${input.eventCode}" already exists`);
    }
    return eventRepository.create(input);
  },

  async update(id: string, input: UpdateEventInput): Promise<Event> {
    const existing = await eventRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    if (input.eventCode && input.eventCode !== existing.eventCode) {
      const duplicate = await eventRepository.findByEventCode(input.eventCode);
      if (duplicate) {
        throw new ConflictError(`Event code "${input.eventCode}" already exists`);
      }
    }

    return eventRepository.update(id, input);
  },

  async remove(id: string): Promise<void> {
    const existing = await eventRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }
    await eventRepository.remove(id);
  },

  async archive(id: string): Promise<Event> {
    const existing = await eventRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }
    if (existing.archivedAt) {
      return existing;
    }
    return eventRepository.archive(id);
  },

  async addSeats(id: string, seats: number): Promise<Event> {
    const existing = await eventRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }
    return eventRepository.addSeats(id, seats);
  },
};
