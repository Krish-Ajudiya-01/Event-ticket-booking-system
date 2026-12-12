import { Prisma, type Event } from '@prisma/client';
import { prisma } from '../config/database.js';
import type { CreateEventInput, SearchEventsQuery, UpdateEventInput } from '../validators/eventValidator.js';

export const eventRepository = {
  findById(id: string): Promise<Event | null> {
    return prisma.event.findUnique({ where: { id } });
  },

  findByEventCode(eventCode: string): Promise<Event | null> {
    return prisma.event.findUnique({ where: { eventCode } });
  },

  findUpcoming(): Promise<Event[]> {
    return prisma.event.findMany({
      where: {
        startsAt: {
          gt: new Date(),
        },
      },
      orderBy: { startsAt: 'asc' },
    });
  },

  async search(query: SearchEventsQuery): Promise<{ events: Event[]; total: number }> {
    const where: Prisma.EventWhereInput = {};

    if (query.name) {
      where.name = { contains: query.name, mode: 'insensitive' };
    }
    if (query.venue) {
      where.venue = { contains: query.venue, mode: 'insensitive' };
    }
    if (query.category) {
      where.category = { equals: query.category, mode: 'insensitive' };
    }
    if (query.startDate || query.endDate) {
      where.startsAt = {
        ...(query.startDate ? { gte: query.startDate } : {}),
        ...(query.endDate ? { lte: query.endDate } : {}),
      };
    }
    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      where.ticketPrice = {
        ...(query.minPrice !== undefined ? { gte: new Prisma.Decimal(query.minPrice) } : {}),
        ...(query.maxPrice !== undefined ? { lte: new Prisma.Decimal(query.maxPrice) } : {}),
      };
    }

    const skip = (query.page - 1) * query.limit;

    const [events, total] = await Promise.all([
      prisma.event.findMany({
        where,
        orderBy: { [query.sortBy]: query.sortOrder },
        skip,
        take: query.limit,
      }),
      prisma.event.count({ where }),
    ]);

    return { events, total };
  },

  create(data: CreateEventInput): Promise<Event> {
    return prisma.event.create({
      data: {
        eventCode: data.eventCode,
        name: data.name,
        description: data.description || null,
        venue: data.venue,
        category: data.category,
        imageUrl: data.imageUrl || null,
        startsAt: data.startsAt,
        ticketPrice: new Prisma.Decimal(data.ticketPrice),
        seatsAvailable: data.seatsAvailable,
      },
    });
  },

  update(id: string, data: UpdateEventInput): Promise<Event> {
    return prisma.event.update({
      where: { id },
      data: {
        ...(data.eventCode !== undefined ? { eventCode: data.eventCode } : {}),
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.description !== undefined ? { description: data.description || null } : {}),
        ...(data.venue !== undefined ? { venue: data.venue } : {}),
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.imageUrl !== undefined ? { imageUrl: data.imageUrl || null } : {}),
        ...(data.startsAt !== undefined ? { startsAt: data.startsAt } : {}),
        ...(data.ticketPrice !== undefined ? { ticketPrice: new Prisma.Decimal(data.ticketPrice) } : {}),
        ...(data.seatsAvailable !== undefined ? { seatsAvailable: data.seatsAvailable } : {}),
      },
    });
  },

  remove(id: string): Promise<Event> {
    return prisma.event.delete({ where: { id } });
  },

  addSeats(id: string, seats: number): Promise<Event> {
    return prisma.event.update({
      where: { id },
      data: {
        seatsAvailable: { increment: seats },
      },
    });
  },
};
