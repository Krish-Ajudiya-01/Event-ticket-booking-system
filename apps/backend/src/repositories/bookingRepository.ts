import { BookingStatus, Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../utils/errors.js';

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

  async cancelBookingAtomic(bookingId: string, userId: string) {
    return prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: true },
      });

      if (!booking) {
        throw new NotFoundError('Booking not found');
      }

      if (booking.userId !== userId) {
        throw new ForbiddenError('You can only cancel your own bookings');
      }

      if (booking.event.startsAt <= new Date()) {
        throw new BadRequestError('Cannot cancel a booking after the event has started');
      }

      const updated = await tx.booking.updateMany({
        where: {
          id: bookingId,
          userId,
          status: BookingStatus.CONFIRMED,
        },
        data: {
          status: BookingStatus.CANCELLED,
        },
      });

      if (updated.count === 0) {
        throw new ConflictError('Booking is already cancelled');
      }

      await tx.event.update({
        where: { id: booking.eventId },
        data: {
          seatsAvailable: { increment: booking.tickets },
        },
      });

      return tx.booking.findUniqueOrThrow({
        where: { id: bookingId },
        include: { event: true },
      });
    });
  },
};
