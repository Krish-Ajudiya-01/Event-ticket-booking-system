import { Prisma, type Event } from '@prisma/client';
import { prisma } from '../config/database.js';
import { ConflictError } from '../utils/errors.js';
import type {
  CreateEventInput,
  SearchEventsQuery,
  UpdateEventInput,
} from '../validators/eventValidator.js';

export const eventRepository = {
  async reserveSeatsAtCurrentPrice(
    tx: Prisma.TransactionClient,
    eventId: string,
    tickets: number,
    now: Date,
  ): Promise<Prisma.Decimal | null> {
    const [reservation] = await tx.$queryRaw<Array<{ ticketPrice: Prisma.Decimal }>>`
      UPDATE "events"
      SET "seats_available" = "seats_available" - ${tickets}
      WHERE "id" = ${eventId}::uuid
        AND "archived_at" IS NULL
        AND "seats_available" >= ${tickets}
        AND "starts_at" > ${now}
      RETURNING "ticket_price" AS "ticketPrice"
    `;

    return reservation?.ticketPrice ?? null;
  },

  findById(id: string): Promise<Event | null> {
    return prisma.event.findUnique({ where: { id } });
  },

  findByEventCode(eventCode: string): Promise<Event | null> {
    return prisma.event.findUnique({ where: { eventCode } });
  },

  findUpcoming(): Promise<Event[]> {
    return prisma.event.findMany({
      where: {
        archivedAt: null,
        startsAt: {
          gt: new Date(),
        },
      },
      orderBy: { startsAt: 'asc' },
    });
  },

  async search(query: SearchEventsQuery): Promise<{ events: Event[]; total: number }> {
    const now = new Date();
    const where: Prisma.EventWhereInput = {
      archivedAt: null,
      startsAt: { gt: now },
    };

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
        gt: now,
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
    if (data.seatsAvailable !== undefined) {
      return prisma.$transaction(async (tx) => {
        const [lockedEvent] = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "events" WHERE "id" = ${id}::uuid FOR UPDATE
        `;

        if (lockedEvent) {
          const confirmedBookings = await tx.booking.count({
            where: { eventId: id, status: 'CONFIRMED' },
          });
          if (confirmedBookings > 0) {
            throw new ConflictError(
              'Available seats cannot be replaced while confirmed bookings exist; use add-seats to increase inventory',
            );
          }
        }

        return tx.event.update({
          where: { id },
          data: this.buildUpdateData(data),
        });
      });
    }

    return prisma.event.update({
      where: { id },
      data: this.buildUpdateData(data),
    });
  },

  buildUpdateData(data: UpdateEventInput): Prisma.EventUpdateInput {
    return {
      ...(data.eventCode !== undefined ? { eventCode: data.eventCode } : {}),
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.description !== undefined ? { description: data.description || null } : {}),
      ...(data.venue !== undefined ? { venue: data.venue } : {}),
      ...(data.category !== undefined ? { category: data.category } : {}),
      ...(data.imageUrl !== undefined ? { imageUrl: data.imageUrl || null } : {}),
      ...(data.startsAt !== undefined ? { startsAt: data.startsAt } : {}),
      ...(data.ticketPrice !== undefined
        ? { ticketPrice: new Prisma.Decimal(data.ticketPrice) }
        : {}),
      ...(data.seatsAvailable !== undefined ? { seatsAvailable: data.seatsAvailable } : {}),
    };
  },

  async remove(id: string): Promise<Event> {
    try {
      return await prisma.$transaction(async (tx) => {
        const bookingCount = await tx.booking.count({ where: { eventId: id } });
        if (bookingCount > 0) {
          throw new ConflictError(
            'Events with bookings cannot be deleted; archive the event instead',
          );
        }

        return tx.event.delete({ where: { id } });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
        throw new ConflictError(
          'Events with bookings cannot be deleted; archive the event instead',
        );
      }
      throw error;
    }
  },

  archive(id: string): Promise<Event> {
    return prisma.event.update({
      where: { id },
      data: { archivedAt: new Date() },
    });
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
