import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';

describe('Booking Cancellation API', () => {
  const app = createApp();
  let ownerToken: string;
  let ownerId: string;
  let otherUserToken: string;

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
    const ownerRes = await request(app).post('/api/auth/register').send({
      name: 'Booking Owner',
      email: 'owner@cancel.test',
      password: 'Password123!',
    });
    ownerToken = ownerRes.body.data.token;
    ownerId = ownerRes.body.data.user.id;

    const otherRes = await request(app).post('/api/auth/register').send({
      name: 'Other User',
      email: 'other@cancel.test',
      password: 'Password123!',
    });
    otherUserToken = otherRes.body.data.token;
  });

  it('cancels a confirmed booking and restores seats atomically', async () => {
    const event = await prisma.event.create({
      data: {
        eventCode: 'CANC-01',
        name: 'Summer Gala',
        venue: 'City Hall',
        category: 'Concert',
        startsAt: futureDate(10),
        ticketPrice: '80.00',
        seatsAvailable: 10,
      },
    });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 4 });
    const bookingId = bookRes.body.data.booking.id;

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.booking.status).toBe('CANCELLED');

    const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.seatsAvailable).toBe(10);
  });

  it('allows an owner to cancel a future booking after its event is archived', async () => {
    const event = await prisma.event.create({
      data: {
        eventCode: 'CANC-ARCHIVE',
        name: 'Archived Future Event',
        venue: 'Closed Hall',
        category: 'Concert',
        startsAt: futureDate(10),
        ticketPrice: '90.00',
        seatsAvailable: 10,
      },
    });
    const bookResponse = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 2 });
    const bookingId = bookResponse.body.data.booking.id;
    await prisma.event.update({
      where: { id: event.id },
      data: { archivedAt: new Date() },
    });

    const cancelResponse = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(cancelResponse.status).toBe(200);
    expect(cancelResponse.body.data.booking.status).toBe('CANCELLED');
    const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.seatsAvailable).toBe(10);
  });

  it('rejects cancellation by another user with 403', async () => {
    const event = await prisma.event.create({
      data: {
        eventCode: 'CANC-02',
        name: 'Private Show',
        venue: 'Lounge',
        category: 'Theatre',
        startsAt: futureDate(10),
        ticketPrice: '50.00',
        seatsAvailable: 10,
      },
    });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 2 });
    const bookingId = bookRes.body.data.booking.id;

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${otherUserToken}`);

    expect(cancelRes.status).toBe(403);
    const dbBooking = await prisma.booking.findUnique({ where: { id: bookingId } });
    expect(dbBooking?.status).toBe('CONFIRMED');
  });

  it('rejects cancellation after the event has started', async () => {
    const event = await prisma.event.create({
      data: {
        eventCode: 'CANC-PAST',
        name: 'Started Event',
        venue: 'Arena',
        category: 'Sports',
        startsAt: pastDate(1),
        ticketPrice: '100.00',
        seatsAvailable: 10,
      },
    });

    const booking = await prisma.booking.create({
      data: {
        userId: ownerId,
        eventId: event.id,
        tickets: 2,
        ticketPriceAtBooking: '100.00',
        totalPrice: '200.00',
        status: 'CONFIRMED',
      },
    });

    const cancelRes = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(cancelRes.status).toBe(400);
    expect(cancelRes.body.error.message).toMatch(/started|past/i);
  });

  it('rejects duplicate cancellation and prevents concurrent cancellations from restoring seats twice', async () => {
    const event = await prisma.event.create({
      data: {
        eventCode: 'CANC-CONC',
        name: 'Concurrent Cancel Show',
        venue: 'Main Hall',
        category: 'Conference',
        startsAt: futureDate(10),
        ticketPrice: '75.00',
        seatsAvailable: 10,
      },
    });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 3 });
    const bookingId = bookRes.body.data.booking.id;

    const parallelCancels = await Promise.all(
      Array.from({ length: 4 }, () =>
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${ownerToken}`),
      ),
    );

    const succeeded = parallelCancels.filter((r) => r.status === 200);
    const rejected = parallelCancels.filter((r) => r.status === 409);

    expect(succeeded).toHaveLength(1);
    expect(rejected).toHaveLength(3);

    const finalEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(finalEvent?.seatsAvailable).toBe(10);
  });

  it('returns client errors for malformed and missing booking UUIDs', async () => {
    const malformed = await request(app)
      .post('/api/bookings/not-a-uuid/cancel')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(malformed.status).toBe(400);

    const missing = await request(app)
      .post('/api/bookings/00000000-0000-4000-8000-000000000001/cancel')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(missing.status).toBe(404);
  });
});
