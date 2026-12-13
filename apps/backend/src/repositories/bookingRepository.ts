import { BookingStatus } from '@prisma/client';
import { prisma } from '../config/database.js';
import { eventRepository } from './eventRepository.js';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../utils/errors.js';

export const bookingRepository = {
  async bookTicketsAtomic(userId: string, eventId: string, tickets: number) {
    return prisma.$transaction(async (tx) => {
      const now = new Date();
      const ticketPriceAtBooking = await eventRepository.reserveSeatsAtCurrentPrice(
        tx,
        eventId,
        tickets,
        now,
      );
      if (!ticketPriceAtBooking) {
        const event = await tx.event.findUnique({ where: { id: eventId } });
        if (!event || event.archivedAt) {
          throw new NotFoundError('Event not found');
        }
        if (event.startsAt <= now) {
          throw new BadRequestError(
            'Past events or events that have already started cannot be booked',
          );
        }
        throw new ConflictError('Not enough seats available for this event');
      }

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
