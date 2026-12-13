import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';

describe('Event Management APIs', () => {
  const app = createApp();

  let adminToken: string;
  let userToken: string;

  const futureIso = (daysFromNow: number) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + daysFromNow);
    d.setUTCHours(18, 0, 0, 0);
    return d.toISOString();
  };

  const pastIso = (daysAgo: number) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - daysAgo);
    return d.toISOString();
  };

  beforeEach(async () => {
    const adminHash = await bcrypt.hash('AdminPass123!', 10);
    await prisma.user.create({
      data: {
        name: 'Admin User',
        email: 'admin@events.test',
        passwordHash: adminHash,
        role: 'ADMIN',
      },
    });

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@events.test',
      password: 'AdminPass123!',
    });
    adminToken = adminLogin.body.data.token;

    const userReg = await request(app).post('/api/auth/register').send({
      name: 'Regular User',
      email: 'user@events.test',
      password: 'UserPass123!',
    });
    userToken = userReg.body.data.token;
  });

  describe('POST /api/events', () => {
    it('allows ADMIN to create an event', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-2026-01',
          name: 'Tech Conference',
          venue: 'Convention Center',
          category: 'Conference',
          startsAt: futureIso(10),
          ticketPrice: 150.5,
          seatsAvailable: 100,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.event).toMatchObject({
        eventCode: 'EVT-2026-01',
        name: 'Tech Conference',
        venue: 'Convention Center',
        category: 'Conference',
        seatsAvailable: 100,
      });
      expect(Number(res.body.data.event.ticketPrice)).toBe(150.5);
    });

    it('rejects normal USER from creating an event with 403', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventCode: 'EVT-2026-02',
          name: 'Unauthorized Event',
          venue: 'Hall A',
          category: 'Concert',
          startsAt: futureIso(5),
          ticketPrice: 50,
          seatsAvailable: 20,
        });

      expect(res.status).toBe(403);
    });

    it('rejects duplicate eventCode with 409', async () => {
      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'DUP-CODE',
          name: 'First Event',
          venue: 'Venue A',
          category: 'Concert',
          startsAt: futureIso(5),
          ticketPrice: 40,
          seatsAvailable: 50,
        });

      const dupRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'DUP-CODE',
          name: 'Second Event',
          venue: 'Venue B',
          category: 'Sports',
          startsAt: futureIso(6),
          ticketPrice: 60,
          seatsAvailable: 80,
        });

      expect(dupRes.status).toBe(409);
      expect(dupRes.body.error.message).toMatch(/event code/i);
    });
  });

  describe('GET /api/events', () => {
    it('returns only upcoming events for authenticated users', async () => {
      await prisma.event.createMany({
        data: [
          {
            eventCode: 'PAST-1',
            name: 'Past Event',
            venue: 'Old Hall',
            category: 'Concert',
            startsAt: pastIso(2),
            ticketPrice: '25.00',
            seatsAvailable: 10,
          },
          {
            eventCode: 'UP-1',
            name: 'Upcoming Event',
            venue: 'New Hall',
            category: 'Conference',
            startsAt: futureIso(5),
            ticketPrice: '75.00',
            seatsAvailable: 50,
          },
        ],
      });

      const unauth = await request(app).get('/api/events');
      expect(unauth.status).toBe(401);

      const res = await request(app).get('/api/events').set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.events).toHaveLength(1);
      expect(res.body.data.events[0].eventCode).toBe('UP-1');
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      await prisma.event.createMany({
        data: [
          {
            eventCode: 'SRCH-1',
            name: 'Rock Night Live',
            venue: 'Madison Square Garden',
            category: 'Concert',
            startsAt: futureIso(5),
            ticketPrice: '50.00',
            seatsAvailable: 100,
          },
          {
            eventCode: 'SRCH-2',
            name: 'TypeScript Conf',
            venue: 'Moscone Center',
            category: 'Conference',
            startsAt: futureIso(15),
            ticketPrice: '200.00',
            seatsAvailable: 80,
          },
          {
            eventCode: 'SRCH-3',
            name: 'Championship Finals',
            venue: 'National Stadium',
            category: 'Sports',
            startsAt: futureIso(25),
            ticketPrice: '120.00',
            seatsAvailable: 300,
          },
        ],
      });
    });

    it('filters by name, venue, category, date range, and price range', async () => {
      const byName = await request(app)
        .get('/api/events/search?name=rock')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byName.status).toBe(200);
      expect(byName.body.data.events).toHaveLength(1);
      expect(byName.body.data.events[0].eventCode).toBe('SRCH-1');

      const byVenue = await request(app)
        .get('/api/events/search?venue=moscone')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byVenue.body.data.events).toHaveLength(1);
      expect(byVenue.body.data.events[0].eventCode).toBe('SRCH-2');

      const byCategory = await request(app)
        .get('/api/events/search?category=Sports')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byCategory.body.data.events).toHaveLength(1);
      expect(byCategory.body.data.events[0].eventCode).toBe('SRCH-3');

      const byPrice = await request(app)
        .get('/api/events/search?minPrice=100&maxPrice=150')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byPrice.body.data.events).toHaveLength(1);
      expect(byPrice.body.data.events[0].eventCode).toBe('SRCH-3');

      const byDateRange = await request(app)
        .get(`/api/events/search?startDate=${futureIso(10)}&endDate=${futureIso(20)}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(byDateRange.body.data.events).toHaveLength(1);
      expect(byDateRange.body.data.events[0].eventCode).toBe('SRCH-2');
    });

    it('supports pagination and sorting', async () => {
      const res = await request(app)
        .get('/api/events/search?page=1&limit=2&sortBy=ticketPrice&sortOrder=desc')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.events).toHaveLength(2);
      expect(res.body.data.events[0].eventCode).toBe('SRCH-2');
      expect(res.body.data.meta).toMatchObject({
        total: 3,
        page: 1,
        limit: 2,
        totalPages: 2,
      });
    });

    it('returns only upcoming non-archived events in default search results', async () => {
      await prisma.event.createMany({
        data: [
          {
            eventCode: 'SRCH-TIME-PAST',
            name: 'Search Visibility Past Event',
            venue: 'Old Hall',
            category: 'Concert',
            startsAt: pastIso(1),
            ticketPrice: '20.00',
            seatsAvailable: 10,
          },
          {
            eventCode: 'SRCH-TIME-UP',
            name: 'Search Visibility Upcoming Event',
            venue: 'New Hall',
            category: 'Concert',
            startsAt: futureIso(5),
            ticketPrice: '30.00',
            seatsAvailable: 10,
          },
          {
            eventCode: 'SRCH-TIME-ARCH',
            name: 'Search Visibility Archived Event',
            venue: 'Hidden Hall',
            category: 'Concert',
            startsAt: futureIso(6),
            ticketPrice: '40.00',
            seatsAvailable: 10,
            archivedAt: new Date(),
          },
        ],
      });

      const response = await request(app)
        .get('/api/events/search?name=Search%20Visibility')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(
        response.body.data.events.map((event: { eventCode: string }) => event.eventCode),
      ).toEqual(['SRCH-TIME-UP']);
      expect(response.body.data.meta.total).toBe(1);
    });
  });

  describe('PUT /api/events/:id, DELETE /api/events/:id, POST /api/events/:id/add-seats', () => {
    it('deletes an event that has no booking history', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'DEL-EMPTY',
          name: 'Unbooked Event',
          venue: 'Small Hall',
          category: 'Theatre',
          startsAt: futureIso(8),
          ticketPrice: 40,
          seatsAvailable: 20,
        },
      });

      const response = await request(app)
        .delete(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(await prisma.event.findUnique({ where: { id: event.id } })).toBeNull();
    });

    it('prevents deleting an event with bookings and preserves its booking history', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'DEL-HISTORY',
          name: 'Booked Event',
          venue: 'Main Hall',
          category: 'Concert',
          startsAt: futureIso(8),
          ticketPrice: 60,
          seatsAvailable: 10,
        },
      });
      const bookingResponse = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });
      const bookingId = bookingResponse.body.data.booking.id;

      await expect(prisma.event.delete({ where: { id: event.id } })).rejects.toMatchObject({
        code: 'P2003',
      });

      const response = await request(app)
        .delete(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(409);
      expect(await prisma.event.findUnique({ where: { id: event.id } })).not.toBeNull();
      expect(await prisma.booking.findUnique({ where: { id: bookingId } })).not.toBeNull();
    });

    it('archives an event with bookings and preserves the user booking history', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'ARC-HISTORY',
          name: 'Archived Concert',
          venue: 'Grand Hall',
          category: 'Concert',
          startsAt: futureIso(8),
          ticketPrice: 75,
          seatsAvailable: 12,
        },
      });
      const bookingResponse = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });
      const bookingId = bookingResponse.body.data.booking.id;

      const archiveResponse = await request(app)
        .post(`/api/events/${event.id}/archive`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(archiveResponse.status).toBe(200);
      expect(archiveResponse.body.data.event.archivedAt).toBeTruthy();

      const historyResponse = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);
      expect(historyResponse.status).toBe(200);
      expect(historyResponse.body.data.bookings).toContainEqual(
        expect.objectContaining({
          id: bookingId,
          event: expect.objectContaining({
            id: event.id,
            name: 'Archived Concert',
            archivedAt: expect.any(String),
          }),
        }),
      );
      expect(await prisma.booking.findUnique({ where: { id: bookingId } })).not.toBeNull();
    });

    it('excludes archived events from public upcoming listings and search', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'ARC-SEARCH',
          name: 'Hidden from Search',
          venue: 'Secret Venue',
          category: 'Concert',
          startsAt: futureIso(8),
          ticketPrice: 45,
          seatsAvailable: 10,
        },
      });
      await prisma.event.update({
        where: { id: event.id },
        data: { archivedAt: new Date() },
      });

      const searchResponse = await request(app)
        .get('/api/events/search?name=Hidden%20from%20Search')
        .set('Authorization', `Bearer ${userToken}`);
      expect(searchResponse.status).toBe(200);
      expect(searchResponse.body.data.events).toHaveLength(0);
      expect(searchResponse.body.data.meta.total).toBe(0);

      const upcomingResponse = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      expect(upcomingResponse.status).toBe(200);
      expect(upcomingResponse.body.data.events).not.toContainEqual(
        expect.objectContaining({ id: event.id }),
      );
    });

    it('returns client errors for malformed and missing event UUIDs', async () => {
      const malformed = await request(app)
        .get('/api/events/not-a-uuid')
        .set('Authorization', `Bearer ${userToken}`);
      expect(malformed.status).toBe(400);

      const missing = await request(app)
        .get('/api/events/00000000-0000-4000-8000-000000000001')
        .set('Authorization', `Bearer ${userToken}`);
      expect(missing.status).toBe(404);
    });

    it('allows adding seats with confirmed bookings and preserves cancellation accounting', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'INV-ADD-CANCEL',
          name: 'Inventory Add Cancellation',
          venue: 'Main Hall',
          category: 'Concert',
          startsAt: futureIso(8),
          ticketPrice: 70,
          seatsAvailable: 10,
        },
      });
      const bookingResponse = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });
      const bookingId = bookingResponse.body.data.booking.id;

      const addResponse = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 4 });
      expect(addResponse.status).toBe(200);
      expect(addResponse.body.data.event.seatsAvailable).toBe(11);

      const cancelResponse = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(cancelResponse.status).toBe(200);
      const finalEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(finalEvent?.seatsAvailable).toBe(14);
      expect(finalEvent!.seatsAvailable).toBeGreaterThanOrEqual(0);
    });

    it('rejects replacing available seats while confirmed bookings exist', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'INV-SET-ACTIVE',
          name: 'Inventory Set Active',
          venue: 'Main Hall',
          category: 'Concert',
          startsAt: futureIso(8),
          ticketPrice: 70,
          seatsAvailable: 10,
        },
      });
      await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });

      const response = await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seatsAvailable: 1 });

      expect(response.status).toBe(409);
      expect(response.body.error.message).toMatch(/confirmed bookings|add-seats/i);
      const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchanged?.seatsAvailable).toBe(7);
      expect(unchanged!.seatsAvailable).toBeGreaterThanOrEqual(0);
    });

    it('allows ADMIN to update event, reject duplicate code, add seats, and delete event', async () => {
      const createA = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'UPD-A',
          name: 'Event A',
          venue: 'Venue A',
          category: 'Theatre',
          startsAt: futureIso(8),
          ticketPrice: 90,
          seatsAvailable: 40,
        });
      const eventId = createA.body.data.event.id;

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'UPD-B',
          name: 'Event B',
          venue: 'Venue B',
          category: 'Theatre',
          startsAt: futureIso(9),
          ticketPrice: 90,
          seatsAvailable: 40,
        });

      const dupCodeUpdate = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'UPD-B' });
      expect(dupCodeUpdate.status).toBe(409);

      const validUpdate = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Event A Updated', ticketPrice: 110 });
      expect(validUpdate.status).toBe(200);
      expect(validUpdate.body.data.event.name).toBe('Event A Updated');

      const addSeats = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 25 });
      expect(addSeats.status).toBe(200);
      expect(addSeats.body.data.event.seatsAvailable).toBe(65);

      for (const seats of [0, -5, 1.5]) {
        const badSeats = await request(app)
          .post(`/api/events/${eventId}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ seats });
        expect(badSeats.status).toBe(400);
      }

      const inventoryAfterInvalidChanges = await prisma.event.findUnique({
        where: { id: eventId },
      });
      expect(inventoryAfterInvalidChanges?.seatsAvailable).toBe(65);
      expect(inventoryAfterInvalidChanges!.seatsAvailable).toBeGreaterThanOrEqual(0);

      const delRes = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delRes.status).toBe(200);

      const dbEvent = await prisma.event.findUnique({ where: { id: eventId } });
      expect(dbEvent).toBeNull();
    });
  });
});
