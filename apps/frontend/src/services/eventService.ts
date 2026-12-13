import type { EventItem, PaginationMeta, SearchEventsParams } from '../types';
import { api } from './api';

export interface EventFormPayload {
  eventCode: string;
  name: string;
  description?: string;
  venue: string;
  category: string;
  imageUrl?: string;
  startsAt: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export const eventService = {
  async listUpcoming(): Promise<EventItem[]> {
    const res = await api.get('/events');
    return res.data.data.events;
  },

  async getById(id: string): Promise<EventItem> {
    const res = await api.get(`/events/${id}`);
    return res.data.data.event;
  },

  async search(
    params: SearchEventsParams,
    signal?: AbortSignal,
  ): Promise<{ events: EventItem[]; meta: PaginationMeta }> {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null),
    );
    const res = await api.get('/events/search', { params: cleanParams, signal });
    return res.data.data;
  },

  async create(payload: EventFormPayload): Promise<EventItem> {
    const res = await api.post('/events', payload);
    return res.data.data.event;
  },

  async update(id: string, payload: Partial<EventFormPayload>): Promise<EventItem> {
    const res = await api.put(`/events/${id}`, payload);
    return res.data.data.event;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/events/${id}`);
  },

  async addSeats(id: string, seats: number): Promise<EventItem> {
    const res = await api.post(`/events/${id}/add-seats`, { seats });
    return res.data.data.event;
  },
};
