import { BookingStatus } from '@prisma/client';
import { prisma } from '../config/database.js';

export interface AdminDashboardMetrics {
  totalEvents: number;
  upcomingEvents: number;
  availableSeats: number;
  totalBookings: number;
  confirmedBookings: number;
  cancelledBookings: number;
}

export const adminDashboardRepository = {
  async getMetrics(): Promise<AdminDashboardMetrics> {
    const now = new Date();
    const upcomingEventFilter = {
      archivedAt: null,
      startsAt: { gt: now },
    };

    const [
      totalEvents,
      upcomingEvents,
      seatAggregate,
      totalBookings,
      confirmedBookings,
      cancelledBookings,
    ] = await Promise.all([
      prisma.event.count(),
      prisma.event.count({ where: upcomingEventFilter }),
      prisma.event.aggregate({
        where: upcomingEventFilter,
        _sum: { seatsAvailable: true },
      }),
      prisma.booking.count(),
      prisma.booking.count({ where: { status: BookingStatus.CONFIRMED } }),
      prisma.booking.count({ where: { status: BookingStatus.CANCELLED } }),
    ]);

    return {
      totalEvents,
      upcomingEvents,
      availableSeats: seatAggregate._sum.seatsAvailable ?? 0,
      totalBookings,
      confirmedBookings,
      cancelledBookings,
    };
  },
};
