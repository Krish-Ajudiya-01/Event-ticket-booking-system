import { bookingRepository } from '../repositories/bookingRepository.js';

export const bookingService = {
  async bookTickets(userId: string, eventId: string, tickets: number) {
    return bookingRepository.bookTicketsAtomic(userId, eventId, tickets);
  },

  async getUserBookings(userId: string) {
    return bookingRepository.findByUserId(userId);
  },
};
