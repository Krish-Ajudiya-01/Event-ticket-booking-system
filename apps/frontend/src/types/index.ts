export type UserRole = 'USER' | 'ADMIN';
export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt?: string;
}

export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  description: string | null;
  venue: string;
  category: string;
  imageUrl: string | null;
  startsAt: string;
  ticketPrice: string | number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

export interface BookingItem {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  ticketPriceAtBooking: string | number;
  totalPrice: string | number;
  bookedAt: string;
  status: BookingStatus;
  event: EventItem;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface SearchEventsParams {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: number;
  maxPrice?: number;
  page?: number;
  limit?: number;
  sortBy?: 'startsAt' | 'ticketPrice' | 'name' | 'seatsAvailable';
  sortOrder?: 'asc' | 'desc';
}
