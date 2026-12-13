import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';

describe('Admin dashboard metrics API', () => {
  const app = createApp();
  let adminToken: string;
  let userId: string;

  beforeEach(async () => {
    const passwordHash = await bcrypt.hash('AdminPassword123!', 10);
    await prisma.user.create({
      data: {
        name: 'Dashboard Admin',
        email: 'dashboard-admin@example.test',
        passwordHash,
        role: 'ADMIN',
      },
    });
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'dashboard-admin@example.test',
      password: 'AdminPassword123!',
    });
    adminToken = adminLogin.body.data.token;

    const user = await prisma.user.create({
      data: {
        name: 'Dashboard User',
        email: 'dashboard-user@example.test',
        passwordHash,
      },
    });
    userId = user.id;
  });

  it('aggregates global event and booking metrics beyond the first 100 events', async () => {
    const future = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
    const past = new Date(Date.now() - 24 * 60 * 60 * 1000);
    await prisma.event.createMany({
      data: [
        ...Array.from({ length: 105 }, (_, index) => ({
          eventCode: `DASH-UP-${String(index).padStart(3, '0')}`,
          name: `Upcoming Event ${index}`,
          venue: 'Dashboard Venue',
          category: 'Concert',
          startsAt: future,
          ticketPrice: '50.00',
          seatsAvailable: 4,
        })),
        {
          eventCode: 'DASH-PAST',
          name: 'Past Event',
          venue: 'Dashboard Venue',
          category: 'Concert',
          startsAt: past,
          ticketPrice: '50.00',
          seatsAvailable: 30,
        },
        {
          eventCode: 'DASH-ARCHIVED',
          name: 'Archived Event',
          venue: 'Dashboard Venue',
          category: 'Concert',
          startsAt: future,
          ticketPrice: '50.00',
          seatsAvailable: 100,
          archivedAt: new Date(),
        },
      ],
    });
    const firstEvent = await prisma.event.findUniqueOrThrow({
      where: { eventCode: 'DASH-UP-000' },
    });
    await prisma.booking.createMany({
      data: [
        {
          userId,
          eventId: firstEvent.id,
          tickets: 2,
          ticketPriceAtBooking: '50.00',
          totalPrice: '100.00',
          status: 'CONFIRMED',
        },
        {
          userId,
          eventId: firstEvent.id,
          tickets: 1,
          ticketPriceAtBooking: '50.00',
          totalPrice: '50.00',
          status: 'CANCELLED',
        },
      ],
    });

    const response = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data.metrics).toEqual({
      totalEvents: 107,
      upcomingEvents: 105,
      availableSeats: 420,
      totalBookings: 2,
      confirmedBookings: 1,
      cancelledBookings: 1,
    });
  });

  it('restricts dashboard metrics to administrators', async () => {
    const user = await request(app).post('/api/auth/register').send({
      name: 'Regular User',
      email: 'dashboard-regular@example.test',
      password: 'UserPassword123!',
    });

    const response = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${user.body.data.token}`);

    expect(response.status).toBe(403);
  });
});
