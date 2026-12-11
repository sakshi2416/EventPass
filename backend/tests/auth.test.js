import { describe, it, expect, beforeEach, afterEach, beforeAll } from 'vitest';
import request from 'supertest';
import express from 'express';
import { createApp } from '../src/app.js';
import { createDatabase } from '../src/config/database.js';
import { authenticate, requireAdmin } from '../src/middleware/auth.middleware.js';
import { ensureAdminUser } from '../src/services/adminSeed.service.js';

describe('Authentication & Authorization API', () => {
    let app;
    let db;

    beforeAll(() => {
        process.env.JWT_SECRET = 'test-jwt-secret-key';
    });

    beforeEach(async () => {
        db = await createDatabase(':memory:');
        app = createApp(db);
    });

    afterEach(() => {
        db.close();
    });

    describe('POST /api/auth/register', () => {
        it('should register a new user successfully', async () => {
            const response = await request(app).post('/api/auth/register').send({
                name: 'Sakshi',
                email: 'sakshi@example.com',
                password: 'Password123!'
            });

            expect(response.status).toBe(201);
            expect(response.body.message).toBe('User registered successfully');
            expect(response.body.user.email).toBe('sakshi@example.com');
            expect(response.body.user.role).toBe('user');
            expect(response.body.user.password_hash).toBeUndefined();
        });

        it('should reject duplicate email addresses', async () => {
            const user = {
                name: 'Sakshi',
                email: 'sakshi@example.com',
                password: 'Password123!'
            };

            await request(app).post('/api/auth/register').send(user);

            const response = await request(app).post('/api/auth/register').send(user);

            expect(response.status).toBe(409);
            expect(response.body.message).toBe('Email already registered');
        });

        it('should reject missing required fields', async () => {
            const response = await request(app)
                .post('/api/auth/register')
                .send({ email: 'sakshi@example.com' });

            expect(response.status).toBe(400);
        });

        it('should reject invalid email format', async () => {
            const response = await request(app).post('/api/auth/register').send({
                name: 'Sakshi',
                email: 'not-an-email',
                password: 'Password123!'
            });

            expect(response.status).toBe(400);
            expect(response.body.message).toMatch(/valid name and email/i);
        });

        it('should reject non-string fields without crashing', async () => {
            const response = await request(app).post('/api/auth/register').send({
                name: 12345,
                email: 'sakshi@example.com',
                password: 'Password123!'
            });

            expect(response.status).toBe(400);
        });

        it('should never allow public registration to create an admin', async () => {
            const response = await request(app).post('/api/auth/register').send({
                name: 'Sneaky User',
                email: 'sneaky@example.com',
                password: 'Password123!',
                role: 'admin'
            });

            expect(response.status).toBe(201);
            expect(response.body.user.role).toBe('user');
        });

        it('should store a hashed password instead of plain text', async () => {
            await request(app).post('/api/auth/register').send({
                name: 'Sakshi',
                email: 'sakshi@example.com',
                password: 'Password123!'
            });

            const result = db.raw.exec(
                "SELECT password_hash FROM users WHERE email = 'sakshi@example.com'"
            );

            const passwordHash = result[0].values[0][0];

            expect(passwordHash).not.toBe('Password123!');
            expect(passwordHash).toBeTruthy();
        });
    });

    describe('POST /api/auth/login', () => {
        beforeEach(async () => {
            await request(app).post('/api/auth/register').send({
                name: 'Sakshi',
                email: 'sakshi@example.com',
                password: 'Password123!'
            });
        });

        it('should log in with valid credentials and return a JWT', async () => {
            const response = await request(app).post('/api/auth/login').send({
                email: 'SAKSHI@example.com',
                password: 'Password123!'
            });

            expect(response.status).toBe(200);
            expect(response.body.message).toBe('Login successful');
            expect(typeof response.body.token).toBe('string');
            expect(response.body.token.split('.')).toHaveLength(3);
            expect(response.body.user).toEqual({
                id: expect.any(Number),
                name: 'Sakshi',
                email: 'sakshi@example.com',
                role: 'user'
            });
            expect(response.body.user.password_hash).toBeUndefined();
        });

        it('should reject an incorrect password', async () => {
            const response = await request(app).post('/api/auth/login').send({
                email: 'sakshi@example.com',
                password: 'WrongPassword!'
            });

            expect(response.status).toBe(401);
            expect(response.body.message).toBe('Invalid email or password');
        });

        it('should reject an unregistered email', async () => {
            const response = await request(app).post('/api/auth/login').send({
                email: 'nobody@example.com',
                password: 'Password123!'
            });

            expect(response.status).toBe(401);
            expect(response.body.message).toBe('Invalid email or password');
        });

        it('should reject missing login fields', async () => {
            const response = await request(app).post('/api/auth/login').send({
                email: 'sakshi@example.com'
            });

            expect(response.status).toBe(400);
        });
    });

    describe('JWT Protection & Role Authorization', () => {
        it('should reject /api/auth/me without a token', async () => {
            const response = await request(app).get('/api/auth/me');
            expect(response.status).toBe(401);
        });

        it('should reject /api/auth/me with an invalid token', async () => {
            const response = await request(app)
                .get('/api/auth/me')
                .set('Authorization', 'Bearer invalid.jwt.token');

            expect(response.status).toBe(401);
        });

        it('should return current user for /api/auth/me with a valid token', async () => {
            await request(app).post('/api/auth/register').send({
                name: 'Sakshi',
                email: 'sakshi@example.com',
                password: 'Password123!'
            });

            const loginRes = await request(app).post('/api/auth/login').send({
                email: 'sakshi@example.com',
                password: 'Password123!'
            });

            const meRes = await request(app)
                .get('/api/auth/me')
                .set('Authorization', `Bearer ${loginRes.body.token}`);

            expect(meRes.status).toBe(200);
            expect(meRes.body.user.email).toBe('sakshi@example.com');
            expect(meRes.body.user.role).toBe('user');
        });

        it('should forbid non-admin users from admin-only routes and allow admins', async () => {
            await ensureAdminUser(db, {
                name: 'Admin User',
                email: 'admin@example.com',
                password: 'AdminPassword123!'
            });

            await request(app).post('/api/auth/register').send({
                name: 'Normal User',
                email: 'user@example.com',
                password: 'Password123!'
            });

            const userLogin = await request(app).post('/api/auth/login').send({
                email: 'user@example.com',
                password: 'Password123!'
            });
            const adminLogin = await request(app).post('/api/auth/login').send({
                email: 'admin@example.com',
                password: 'AdminPassword123!'
            });

            const testApp = express();
            testApp.get('/admin-check', authenticate(db), requireAdmin, (req, res) => {
                res.status(200).json({ ok: true, role: req.user.role });
            });

            const forbiddenRes = await request(testApp)
                .get('/admin-check')
                .set('Authorization', `Bearer ${userLogin.body.token}`);
            expect(forbiddenRes.status).toBe(403);

            const okRes = await request(testApp)
                .get('/admin-check')
                .set('Authorization', `Bearer ${adminLogin.body.token}`);
            expect(okRes.status).toBe(200);
            expect(okRes.body.role).toBe('admin');
        });

        it('should seed admin idempotently without duplicating', async () => {
            const first = await ensureAdminUser(db, {
                name: 'Site Admin',
                email: 'admin@example.com',
                password: 'AdminPassword123!'
            });
            const second = await ensureAdminUser(db, {
                name: 'Site Admin',
                email: 'admin@example.com',
                password: 'AdminPassword123!'
            });

            expect(first.created).toBe(true);
            expect(second.created).toBe(false);

            const countResult = db.raw.exec(
                "SELECT COUNT(*) FROM users WHERE email = 'admin@example.com' AND role = 'admin'"
            );
            expect(countResult[0].values[0][0]).toBe(1);
        });
    });
});
