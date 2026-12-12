import bcrypt from 'bcryptjs';
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { authenticate, authorize } from '../src/middleware/auth.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

describe('Authentication & Authorization API', () => {
  const app = createApp();

  describe('POST /api/auth/register', () => {
    it('registers a new user, hashes the password in DB, and returns a JWT', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Alice Johnson',
        email: 'Alice@Example.com',
        password: 'StrongPassword123!',
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeTruthy();
      expect(res.body.data.user).toMatchObject({
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'USER',
      });
      expect(res.body.data.user.passwordHash).toBeUndefined();

      const dbUser = await prisma.user.findUnique({
        where: { email: 'alice@example.com' },
      });
      expect(dbUser).not.toBeNull();
      expect(dbUser!.passwordHash).not.toBe('StrongPassword123!');
      const matches = await bcrypt.compare('StrongPassword123!', dbUser!.passwordHash);
      expect(matches).toBe(true);
    });

    it('rejects duplicate email registrations (case-insensitive)', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'Password123!',
      });

      const duplicate = await request(app).post('/api/auth/register').send({
        name: 'Alice Two',
        email: 'ALICE@example.com',
        password: 'Password123!',
      });

      expect(duplicate.status).toBe(409);
      expect(duplicate.body.success).toBe(false);
      expect(duplicate.body.error.message).toMatch(/already/i);
    });

    it('never allows self-assignment of ADMIN role during public registration', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Sneaky User',
        email: 'sneaky@example.com',
        password: 'Password123!',
        role: 'ADMIN',
      });

      expect(res.status).toBe(201);
      expect(res.body.data.user.role).toBe('USER');

      const dbUser = await prisma.user.findUnique({
        where: { email: 'sneaky@example.com' },
      });
      expect(dbUser?.role).toBe('USER');
    });

    it('returns 400 validation error for invalid input', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'A',
        email: 'not-an-email',
        password: '123',
      });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in an existing user with valid credentials and returns JWT', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Bob Smith',
        email: 'bob@example.com',
        password: 'SecretPass123!',
      });

      const res = await request(app).post('/api/auth/login').send({
        email: 'BOB@example.com',
        password: 'SecretPass123!',
      });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeTruthy();
      expect(res.body.data.user.email).toBe('bob@example.com');
      expect(res.body.data.user.passwordHash).toBeUndefined();
    });

    it('rejects wrong password with 401', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Bob Smith',
        email: 'bob@example.com',
        password: 'SecretPass123!',
      });

      const res = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'WrongPassword!',
      });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('rejects non-existent email with 401', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'unknown@example.com',
        password: 'SomePassword123!',
      });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  describe('JWT Middleware & Role-Based Authorization', () => {
    it('rejects missing or invalid JWT on GET /api/auth/me', async () => {
      const noHeader = await request(app).get('/api/auth/me');
      expect(noHeader.status).toBe(401);

      const badToken = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.jwt.token');
      expect(badToken.status).toBe(401);
    });

    it('returns authenticated user profile on GET /api/auth/me with valid JWT', async () => {
      const regRes = await request(app).post('/api/auth/register').send({
        name: 'Carol User',
        email: 'carol@example.com',
        password: 'Password123!',
      });

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${regRes.body.data.token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.user).toMatchObject({
        name: 'Carol User',
        email: 'carol@example.com',
        role: 'USER',
      });
    });

    it('blocks USER role from ADMIN-only routes with 403 and allows ADMIN', async () => {
      const testRouterApp = express();
      testRouterApp.get('/admin-only', authenticate, authorize('ADMIN'), (_req, res) => {
        res.status(200).json({ ok: true });
      });
      testRouterApp.use(errorHandler);

      const userReg = await request(app).post('/api/auth/register').send({
        name: 'Normal User',
        email: 'normal@example.com',
        password: 'Password123!',
      });

      const forbiddenRes = await request(testRouterApp)
        .get('/admin-only')
        .set('Authorization', `Bearer ${userReg.body.data.token}`);
      expect(forbiddenRes.status).toBe(403);

      const adminPasswordHash = await bcrypt.hash('AdminPass123!', 10);
      await prisma.user.create({
        data: {
          name: 'Admin User',
          email: 'admin@example.com',
          passwordHash: adminPasswordHash,
          role: 'ADMIN',
        },
      });
      const adminLogin = await request(app).post('/api/auth/login').send({
        email: 'admin@example.com',
        password: 'AdminPass123!',
      });

      const allowedRes = await request(testRouterApp)
        .get('/admin-only')
        .set('Authorization', `Bearer ${adminLogin.body.data.token}`);
      expect(allowedRes.status).toBe(200);
      expect(allowedRes.body.ok).toBe(true);
    });
  });
});
