import type { BookingItem } from '../types';
import { api } from './api';

export const bookingService = {
  async bookTickets(eventId: string, tickets: number): Promise<BookingItem> {
    const res = await api.post(`/events/${eventId}/book`, { tickets });
    return res.data.data.booking;
  },

  async getMyBookings(): Promise<BookingItem[]> {
    const res = await api.get('/bookings/me');
    return res.data.data.bookings;
  },

  async cancelBooking(bookingId: string): Promise<BookingItem> {
    const res = await api.post(`/bookings/${bookingId}/cancel`);
    return res.data.data.booking;
  },
};
