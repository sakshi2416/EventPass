import { describe, it, expect, beforeAll, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createDatabase } from '../src/config/database.js';
import { ensureAdminUser } from '../src/services/adminSeed.service.js';

function futureIso(daysAhead = 10) {
    return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
}

function pastIso(daysAgo = 2) {
    return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

describe('Ticket Booking & Cancellation API', () => {
    let app;
    let db;
    let adminToken;
    let userToken;
    let otherUserToken;
    let upcomingEventId;
    let pastEventId;

    beforeAll(() => {
        process.env.JWT_SECRET = 'test-jwt-secret-key';
    });

    beforeEach(async () => {
        db = await createDatabase(':memory:');
        app = createApp(db);

        await ensureAdminUser(db, {
            name: 'Admin',
            email: 'admin@example.com',
            password: 'AdminPassword123!'
        });

        const adminLogin = await request(app).post('/api/auth/login').send({
            email: 'admin@example.com',
            password: 'AdminPassword123!'
        });
        adminToken = adminLogin.body.token;

        await request(app).post('/api/auth/register').send({
            name: 'Alice',
            email: 'alice@example.com',
            password: 'Password123!'
        });
        const aliceLogin = await request(app).post('/api/auth/login').send({
            email: 'alice@example.com',
            password: 'Password123!'
        });
        userToken = aliceLogin.body.token;

        await request(app).post('/api/auth/register').send({
            name: 'Bob',
            email: 'bob@example.com',
            password: 'Password123!'
        });
        const bobLogin = await request(app).post('/api/auth/login').send({
            email: 'bob@example.com',
            password: 'Password123!'
        });
        otherUserToken = bobLogin.body.token;

        const eventRes = await request(app)
            .post('/api/events')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                event_code: 'LIVE-101',
                name: 'Symphony Night',
                venue: 'Opera House',
                category: 'Music',
                event_date: futureIso(7),
                price: 60,
                available_seats: 5
            });
        upcomingEventId = eventRes.body.event.id;

        db.raw.run(
            `INSERT INTO events (event_code, name, venue, category, event_date, price, available_seats)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            ['PAST-999', 'Expired Gala', 'Old Hall', 'Theater', pastIso(1), 40, 10]
        );
        const pastRow = db.raw.exec("SELECT id FROM events WHERE event_code = 'PAST-999'");
        pastEventId = pastRow[0].values[0][0];
    });

    afterEach(() => {
        db.close();
    });

    describe('POST /api/events/:id/book', () => {
        it('should book tickets successfully and reduce available seats', async () => {
            const res = await request(app)
                .post(`/api/events/${upcomingEventId}/book`)
                .set('Authorization', `Bearer ${userToken}`)
                .send({ tickets: 2 });

            expect(res.status).toBe(201);
            expect(res.body.booking).toMatchObject({
                id: expect.any(Number),
                event_id: upcomingEventId,
                tickets: 2,
                unit_price: 60,
                total_amount: 120,
                status: 'CONFIRMED'
            });
            expect(res.body.booking.created_at).toBeTruthy();

            const eventRes = await request(app).get(`/api/events/${upcomingEventId}`);
            expect(eventRes.body.event.available_seats).toBe(3);
        });

        it('should require authentication to book tickets', async () => {
            const res = await request(app)
                .post(`/api/events/${upcomingEventId}/book`)
                .send({ tickets: 1 });

            expect(res.status).toBe(401);
        });

        it('should reject bookings exceeding available seats', async () => {
            const res = await request(app)
                .post(`/api/events/${upcomingEventId}/book`)
                .set('Authorization', `Bearer ${userToken}`)
                .send({ tickets: 6 });

            expect(res.status).toBe(400);
            expect(res.body.message).toMatch(/available/i);

            const eventRes = await request(app).get(`/api/events/${upcomingEventId}`);
            expect(eventRes.body.event.available_seats).toBe(5);
        });

        it('should reject invalid ticket quantities', async () => {
            for (const badQty of [0, -1, 1.5, 'two', null]) {
                const res = await request(app)
                    .post(`/api/events/${upcomingEventId}/book`)
                    .set('Authorization', `Bearer ${userToken}`)
                    .send({ tickets: badQty });

                expect(res.status).toBe(400);
            }
        });

        it('should reject booking tickets for past events', async () => {
            const res = await request(app)
                .post(`/api/events/${pastEventId}/book`)
                .set('Authorization', `Bearer ${userToken}`)
                .send({ tickets: 1 });

            expect(res.status).toBe(400);
            expect(res.body.message).toMatch(/past/i);
        });

        it('should preserve seat consistency under concurrent booking requests', async () => {
            const [res1, res2] = await Promise.all([
                request(app)
                    .post(`/api/events/${upcomingEventId}/book`)
                    .set('Authorization', `Bearer ${userToken}`)
                    .send({ tickets: 3 }),
                request(app)
                    .post(`/api/events/${upcomingEventId}/book`)
                    .set('Authorization', `Bearer ${otherUserToken}`)
                    .send({ tickets: 3 })
            ]);

            const statuses = [res1.status, res2.status].sort();
            expect(statuses).toEqual([201, 400]);

            const eventRes = await request(app).get(`/api/events/${upcomingEventId}`);
            expect(eventRes.body.event.available_seats).toBe(2);
        });
    });

    describe('GET /api/bookings/me', () => {
        it('should return only the logged-in user booking history with event details', async () => {
            await request(app)
                .post(`/api/events/${upcomingEventId}/book`)
                .set('Authorization', `Bearer ${userToken}`)
                .send({ tickets: 2 });

            await request(app)
                .post(`/api/events/${upcomingEventId}/book`)
                .set('Authorization', `Bearer ${otherUserToken}`)
                .send({ tickets: 1 });

            const res = await request(app)
                .get('/api/bookings/me')
                .set('Authorization', `Bearer ${userToken}`);

            expect(res.status).toBe(200);
            expect(res.body.bookings).toHaveLength(1);
            expect(res.body.bookings[0]).toMatchObject({
                tickets: 2,
                total_amount: 120,
                status: 'CONFIRMED',
                event_name: 'Symphony Night',
                event_code: 'LIVE-101',
                venue: 'Opera House',
                category: 'Music'
            });
        });
    });

    describe('POST /api/bookings/:id/cancel', () => {
        let bookingId;

        beforeEach(async () => {
            const res = await request(app)
                .post(`/api/events/${upcomingEventId}/book`)
                .set('Authorization', `Bearer ${userToken}`)
                .send({ tickets: 2 });
            bookingId = res.body.booking.id;
        });

        it('should allow owner to cancel before event start and restore seats', async () => {
            const res = await request(app)
                .post(`/api/bookings/${bookingId}/cancel`)
                .set('Authorization', `Bearer ${userToken}`);

            expect(res.status).toBe(200);
            expect(res.body.booking.status).toBe('CANCELLED');

            const eventRes = await request(app).get(`/api/events/${upcomingEventId}`);
            expect(eventRes.body.event.available_seats).toBe(5);
        });

        it('should forbid cancellation by another user', async () => {
            const res = await request(app)
                .post(`/api/bookings/${bookingId}/cancel`)
                .set('Authorization', `Bearer ${otherUserToken}`);

            expect(res.status).toBe(403);

            const eventRes = await request(app).get(`/api/events/${upcomingEventId}`);
            expect(eventRes.body.event.available_seats).toBe(3);
        });

        it('should reject cancelling a booking after the event has started', async () => {
            // Move event_date to the past
            db.raw.run('UPDATE events SET event_date = ? WHERE id = ?', [
                pastIso(1),
                upcomingEventId
            ]);

            const res = await request(app)
                .post(`/api/bookings/${bookingId}/cancel`)
                .set('Authorization', `Bearer ${userToken}`);

            expect(res.status).toBe(400);
            expect(res.body.message).toMatch(/started|past/i);
        });

        it('should reject duplicate cancellation and never restore seats twice', async () => {
            const [res1, res2] = await Promise.all([
                request(app)
                    .post(`/api/bookings/${bookingId}/cancel`)
                    .set('Authorization', `Bearer ${userToken}`),
                request(app)
                    .post(`/api/bookings/${bookingId}/cancel`)
                    .set('Authorization', `Bearer ${userToken}`)
            ]);

            const statuses = [res1.status, res2.status].sort();
            expect(statuses).toEqual([200, 400]);

            const eventRes = await request(app).get(`/api/events/${upcomingEventId}`);
            expect(eventRes.body.event.available_seats).toBe(5);
        });
    });
});
