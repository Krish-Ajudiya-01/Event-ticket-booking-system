import { BookingStatus, Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors.js';

export const bookingRepository = {
  async bookTicketsAtomic(userId: string, eventId: string, tickets: number) {
    return prisma.$transaction(async (tx) => {
      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event) {
        throw new NotFoundError('Event not found');
      }

      const now = new Date();
      if (event.startsAt <= now) {
        throw new BadRequestError('Past events or events that have already started cannot be booked');
      }

      const updated = await tx.event.updateMany({
        where: {
          id: eventId,
          seatsAvailable: { gte: tickets },
          startsAt: { gt: now },
        },
        data: {
          seatsAvailable: { decrement: tickets },
        },
      });

      if (updated.count === 0) {
        throw new ConflictError('Not enough seats available for this event');
      }

      const ticketPriceAtBooking = new Prisma.Decimal(event.ticketPrice);
      const totalPrice = ticketPriceAtBooking.mul(tickets);

      return tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          ticketPriceAtBooking,
          totalPrice,
          status: BookingStatus.CONFIRMED,
        },
        include: {
          event: true,
        },
      });
    });
  },

  findByUserId(userId: string) {
    return prisma.booking.findMany({
      where: { userId },
      include: {
        event: true,
      },
      orderBy: { bookedAt: 'desc' },
    });
  },
};
