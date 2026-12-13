import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import request, { type Response as SupertestResponse } from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';

describe('Ticket Booking APIs', () => {
  const app = createApp();
  let adminToken: string;
  let userToken: string;
  let secondUserToken: string;

  const futureDate = (daysFromNow: number) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + daysFromNow);
    return d;
  };

  const pastDate = (daysAgo: number) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - daysAgo);
    return d;
  };

  beforeEach(async () => {
    const adminHash = await bcrypt.hash('AdminPass123!', 10);
    await prisma.user.create({
      data: {
        name: 'Admin',
        email: 'admin@book.test',
        passwordHash: adminHash,
        role: 'ADMIN',
      },
    });
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@book.test',
      password: 'AdminPass123!',
    });
    adminToken = adminLogin.body.data.token;

    const u1 = await request(app).post('/api/auth/register').send({
      name: 'User One',
      email: 'u1@book.test',
      password: 'Password123!',
    });
    userToken = u1.body.data.token;

    const u2 = await request(app).post('/api/auth/register').send({
      name: 'User Two',
      email: 'u2@book.test',
      password: 'Password123!',
    });
    secondUserToken = u2.body.data.token;
  });

  it('books 1 ticket and multiple tickets, decreasing seatsAvailable and computing exact totalPrice', async () => {
    const event = await prisma.event.create({
      data: {
        eventCode: 'BK-01',
        name: 'Indie Concert',
        venue: 'Arena',
        category: 'Concert',
        startsAt: futureDate(10),
        ticketPrice: '49.99',
        seatsAvailable: 10,
      },
    });

    const singleRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });

    expect(singleRes.status).toBe(201);
    expect(singleRes.body.data.booking.tickets).toBe(1);
    expect(Number(singleRes.body.data.booking.totalPrice)).toBe(49.99);

    const multiRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });

    expect(multiRes.status).toBe(201);
    expect(multiRes.body.data.booking.tickets).toBe(3);
    expect(Number(multiRes.body.data.booking.totalPrice)).toBe(149.97);

    const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.seatsAvailable).toBe(6);
  });

  it('rejects 0, negative, and fractional ticket quantities without changing seats', async () => {
    const event = await prisma.event.create({
      data: {
        eventCode: 'BK-02',
        name: 'Tech Talk',
        venue: 'Hall',
        category: 'Conference',
        startsAt: futureDate(10),
        ticketPrice: '30.00',
        seatsAvailable: 15,
      },
    });

    for (const badQty of [0, -2, 1.5]) {
      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: badQty });

      expect(res.status).toBe(400);
    }

    const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchanged?.seatsAvailable).toBe(15);
  });

  it('rejects booking beyond available seats without modifying seats', async () => {
    const event = await prisma.event.create({
      data: {
        eventCode: 'BK-03',
        name: 'Small Workshop',
        venue: 'Room 1',
        category: 'Workshop',
        startsAt: futureDate(10),
        ticketPrice: '75.00',
        seatsAvailable: 4,
      },
    });

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 5 });

    expect(res.status).toBe(409);
    const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchanged?.seatsAvailable).toBe(4);
  });

  it('rejects booking for past events without modifying seats', async () => {
    const event = await prisma.event.create({
      data: {
        eventCode: 'BK-PAST',
        name: 'Past Event',
        venue: 'Old Hall',
        category: 'Theatre',
        startsAt: pastDate(1),
        ticketPrice: '50.00',
        seatsAvailable: 20,
      },
    });

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/past|started/i);

    const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchanged?.seatsAvailable).toBe(20);
  });

  it('preserves historical ticketPriceAtBooking even if admin updates event price later', async () => {
    const event = await prisma.event.create({
      data: {
        eventCode: 'BK-HIST',
        name: 'Dynamic Price Show',
        venue: 'Grand Theatre',
        category: 'Theatre',
        startsAt: futureDate(12),
        ticketPrice: '100.00',
        seatsAvailable: 20,
      },
    });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });

    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.data.booking.id;

    await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticketPrice: 180 });

    const myBookings = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);

    expect(myBookings.status).toBe(200);
    const found = myBookings.body.data.bookings.find((b: { id: string }) => b.id === bookingId);
    expect(Number(found.ticketPriceAtBooking)).toBe(100);
    expect(Number(found.totalPrice)).toBe(200);
  });

  it('uses the price committed before its seat update when price changes concurrently', async () => {
    const event = await prisma.event.create({
      data: {
        eventCode: 'BK-PRICE-RACE',
        name: 'Concurrent Price Update',
        venue: 'Grand Theatre',
        category: 'Theatre',
        startsAt: futureDate(12),
        ticketPrice: '100.00',
        seatsAvailable: 20,
      },
    });

    let markLockAcquired!: () => void;
    let releaseAdminTransaction!: () => void;
    const lockAcquired = new Promise<void>((resolve) => {
      markLockAcquired = resolve;
    });
    const allowAdminUpdate = new Promise<void>((resolve) => {
      releaseAdminTransaction = resolve;
    });

    const lockClient = new PrismaClient({
      datasources: { db: { url: process.env.DATABASE_URL } },
    });
    const observer = new PrismaClient({
      datasources: { db: { url: process.env.DATABASE_URL } },
    });
    const adminUpdate = lockClient.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM events WHERE id = ${event.id}::uuid FOR UPDATE`;
        markLockAcquired();
        await allowAdminUpdate;
        await tx.event.update({
          where: { id: event.id },
          data: { ticketPrice: '200.00' },
        });
      },
      { timeout: 15000 },
    );

    let bookingResponsePromise: Promise<SupertestResponse>;
    try {
      await lockAcquired;
      bookingResponsePromise = request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 })
        .then((response) => response);

      const deadline = Date.now() + 5000;
      let bookingWaitingForEventLock = false;
      while (Date.now() < deadline) {
        const waitingQueries = await observer.$queryRaw<Array<{ count: bigint }>>`
          SELECT COUNT(*) AS count
          FROM pg_stat_activity
          WHERE datname = current_database()
            AND wait_event_type = 'Lock'
            AND query ILIKE '%UPDATE%'
            AND query ILIKE '%seats_available%'
        `;
        if (Number(waitingQueries[0]?.count ?? 0) > 0) {
          bookingWaitingForEventLock = true;
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 20));
      }

      expect(bookingWaitingForEventLock).toBe(true);
    } finally {
      releaseAdminTransaction();
    }

    try {
      await adminUpdate;
    } finally {
      await Promise.all([lockClient.$disconnect(), observer.$disconnect()]);
    }
    const bookingResponse = await bookingResponsePromise!;

    expect(bookingResponse.status).toBe(201);
    expect(Number(bookingResponse.body.data.booking.ticketPriceAtBooking)).toBe(200);
    expect(Number(bookingResponse.body.data.booking.totalPrice)).toBe(400);

    const persistedBooking = await prisma.booking.findUnique({
      where: { id: bookingResponse.body.data.booking.id },
    });
    expect(Number(persistedBooking?.ticketPriceAtBooking)).toBe(200);
    expect(Number(persistedBooking?.totalPrice)).toBe(400);
  });

  it('prevents concurrent bookings from overselling seats', async () => {
    const event = await prisma.event.create({
      data: {
        eventCode: 'BK-CONC',
        name: 'High Demand Finale',
        venue: 'Main Stadium',
        category: 'Sports',
        startsAt: futureDate(15),
        ticketPrice: '120.00',
        seatsAvailable: 5,
      },
    });

    const requests = Array.from({ length: 5 }, (_, idx) =>
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${idx % 2 === 0 ? userToken : secondUserToken}`)
        .send({ tickets: 2 }),
    );

    const results = await Promise.all(requests);
    const succeeded = results.filter((r) => r.status === 201);
    const failed = results.filter((r) => r.status === 409);

    expect(succeeded).toHaveLength(2);
    expect(failed).toHaveLength(3);

    const finalEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(finalEvent?.seatsAvailable).toBe(1);
  });

  it('returns only the authenticated user bookings on GET /api/bookings/me', async () => {
    const event = await prisma.event.create({
      data: {
        eventCode: 'BK-ME',
        name: 'Jazz Night',
        venue: 'Blue Note',
        category: 'Concert',
        startsAt: futureDate(7),
        ticketPrice: '60.00',
        seatsAvailable: 30,
      },
    });

    await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });

    await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${secondUserToken}`)
      .send({ tickets: 1 });

    const res = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.bookings).toHaveLength(1);
    expect(res.body.data.bookings[0].tickets).toBe(2);
    expect(res.body.data.bookings[0].event.name).toBe('Jazz Night');
  });

  it('returns a client error for a malformed event UUID when booking', async () => {
    const response = await request(app)
      .post('/api/events/not-a-uuid/book')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });

    expect(response.status).toBe(400);
  });
});
