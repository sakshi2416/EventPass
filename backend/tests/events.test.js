import { describe, it, expect, beforeAll, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createDatabase } from '../src/config/database.js';
import { ensureAdminUser } from '../src/services/adminSeed.service.js';

function futureIso(daysAhead = 10) {
    return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
}

function pastIso(daysAgo = 5) {
    return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

describe('Events Management & Search API', () => {
    let app;
    let db;
    let adminToken;
    let userToken;
    let userId;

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

        const regRes = await request(app).post('/api/auth/register').send({
            name: 'Normal User',
            email: 'user@example.com',
            password: 'Password123!'
        });
        userId = regRes.body.user.id;

        const userLogin = await request(app).post('/api/auth/login').send({
            email: 'user@example.com',
            password: 'Password123!'
        });
        userToken = userLogin.body.token;
    });

    afterEach(() => {
        db.close();
    });

    describe('POST /api/events', () => {
        it('should allow admin to create a valid upcoming event', async () => {
            const eventPayload = {
                event_code: 'ROCK-2027',
                name: 'Summer Rock Festival',
                venue: 'Grand Arena',
                category: 'Music',
                event_date: futureIso(15),
                price: 75.5,
                available_seats: 100
            };

            const res = await request(app)
                .post('/api/events')
                .set('Authorization', `Bearer ${adminToken}`)
                .send(eventPayload);

            expect(res.status).toBe(201);
            expect(res.body.event).toMatchObject({
                id: expect.any(Number),
                event_code: 'ROCK-2027',
                name: 'Summer Rock Festival',
                venue: 'Grand Arena',
                category: 'Music',
                price: 75.5,
                available_seats: 100
            });
            expect(res.body.event.created_at).toBeTruthy();
        });

        it('should reject event creation by non-admin users or unauthenticated requests', async () => {
            const payload = {
                event_code: 'TECH-101',
                name: 'Tech Summit',
                venue: 'Convention Center',
                category: 'Conference',
                event_date: futureIso(20),
                price: 50,
                available_seats: 200
            };

            const unauthRes = await request(app).post('/api/events').send(payload);
            expect(unauthRes.status).toBe(401);

            const userRes = await request(app)
                .post('/api/events')
                .set('Authorization', `Bearer ${userToken}`)
                .send(payload);
            expect(userRes.status).toBe(403);
        });

        it('should reject duplicate event codes', async () => {
            const payload = {
                event_code: 'DUP-001',
                name: 'First Event',
                venue: 'Hall A',
                category: 'Workshop',
                event_date: futureIso(10),
                price: 20,
                available_seats: 30
            };

            await request(app)
                .post('/api/events')
                .set('Authorization', `Bearer ${adminToken}`)
                .send(payload);

            const dupRes = await request(app)
                .post('/api/events')
                .set('Authorization', `Bearer ${adminToken}`)
                .send({ ...payload, event_code: 'dup-001', name: 'Second Event' });

            expect(dupRes.status).toBe(409);
            expect(dupRes.body.message).toMatch(/event code/i);
        });

        it('should reject invalid prices, seat quantities, or past dates', async () => {
            const base = {
                event_code: 'VAL-001',
                name: 'Validation Test',
                venue: 'Hall B',
                category: 'Theater',
                event_date: futureIso(10),
                price: 25,
                available_seats: 50
            };

            const negativePrice = await request(app)
                .post('/api/events')
                .set('Authorization', `Bearer ${adminToken}`)
                .send({ ...base, price: -10 });
            expect(negativePrice.status).toBe(400);

            const floatSeats = await request(app)
                .post('/api/events')
                .set('Authorization', `Bearer ${adminToken}`)
                .send({ ...base, event_code: 'VAL-002', available_seats: 5.5 });
            expect(floatSeats.status).toBe(400);

            const negativeSeats = await request(app)
                .post('/api/events')
                .set('Authorization', `Bearer ${adminToken}`)
                .send({ ...base, event_code: 'VAL-003', available_seats: -1 });
            expect(negativeSeats.status).toBe(400);

            const pastDate = await request(app)
                .post('/api/events')
                .set('Authorization', `Bearer ${adminToken}`)
                .send({ ...base, event_code: 'VAL-004', event_date: pastIso(2) });
            expect(pastDate.status).toBe(400);
        });
    });

    describe('GET /api/events and GET /api/events/search', () => {
        beforeEach(async () => {
            await request(app)
                .post('/api/events')
                .set('Authorization', `Bearer ${adminToken}`)
                .send({
                    event_code: 'JAZZ-01',
                    name: 'Evening Jazz Night',
                    venue: 'Blue Note Hall',
                    category: 'Music',
                    event_date: futureIso(5),
                    price: 45,
                    available_seats: 80
                });

            await request(app)
                .post('/api/events')
                .set('Authorization', `Bearer ${adminToken}`)
                .send({
                    event_code: 'DEV-01',
                    name: 'Node.js Conf',
                    venue: 'Tech Hub',
                    category: 'Conference',
                    event_date: futureIso(20),
                    price: 150,
                    available_seats: 300
                });

            await request(app)
                .post('/api/events')
                .set('Authorization', `Bearer ${adminToken}`)
                .send({
                    event_code: 'INDIE-02',
                    name: 'Indie Acoustic Night',
                    venue: 'Blue Note Hall',
                    category: 'Music',
                    event_date: futureIso(30),
                    price: 25,
                    available_seats: 40
                });

            // Insert a past event directly into DB to verify upcoming filter
            db.raw.run(
                `INSERT INTO events (event_code, name, venue, category, event_date, price, available_seats)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                ['PAST-01', 'Old Concert', 'Old Hall', 'Music', pastIso(3), 30, 10]
            );
        });

        it('should list upcoming events ordered by date and exclude past events by default', async () => {
            const res = await request(app).get('/api/events');

            expect(res.status).toBe(200);
            expect(res.body.events).toHaveLength(3);
            expect(res.body.events.map((e) => e.event_code)).toEqual([
                'JAZZ-01',
                'DEV-01',
                'INDIE-02'
            ]);

            const allRes = await request(app).get('/api/events?includePast=true');
            expect(allRes.status).toBe(200);
            expect(allRes.body.events).toHaveLength(4);
        });

        it('should search events by name, venue, category, date range, and price range together', async () => {
            const byCategoryAndVenue = await request(app)
                .get('/api/events/search')
                .query({ category: 'Music', venue: 'Blue Note' });
            expect(byCategoryAndVenue.status).toBe(200);
            expect(byCategoryAndVenue.body.events).toHaveLength(2);

            const multiFilter = await request(app)
                .get('/api/events/search')
                .query({
                    name: 'Jazz',
                    category: 'Music',
                    minPrice: 30,
                    maxPrice: 60,
                    startDate: futureIso(1),
                    endDate: futureIso(10)
                });
            expect(multiFilter.status).toBe(200);
            expect(multiFilter.body.events).toHaveLength(1);
            expect(multiFilter.body.events[0].event_code).toBe('JAZZ-01');
        });
    });

    describe('PUT /api/events/:id, DELETE /api/events/:id, and POST /api/events/:id/add-seats', () => {
        let eventId;

        beforeEach(async () => {
            const res = await request(app)
                .post('/api/events')
                .set('Authorization', `Bearer ${adminToken}`)
                .send({
                    event_code: 'UPD-01',
                    name: 'Comedy Special',
                    venue: 'City Theater',
                    category: 'Comedy',
                    event_date: futureIso(12),
                    price: 35,
                    available_seats: 10
                });
            eventId = res.body.event.id;
        });

        it('should allow admin to update an event and reject non-admin', async () => {
            const userAttempt = await request(app)
                .put(`/api/events/${eventId}`)
                .set('Authorization', `Bearer ${userToken}`)
                .send({ venue: 'Hacked Venue' });
            expect(userAttempt.status).toBe(403);

            const adminUpdate = await request(app)
                .put(`/api/events/${eventId}`)
                .set('Authorization', `Bearer ${adminToken}`)
                .send({
                    name: 'Comedy Gala',
                    venue: 'Main Stage',
                    price: 40
                });
            expect(adminUpdate.status).toBe(200);
            expect(adminUpdate.body.event.name).toBe('Comedy Gala');
            expect(adminUpdate.body.event.venue).toBe('Main Stage');
            expect(adminUpdate.body.event.price).toBe(40);
        });

        it('should prevent reducing available_seats below the number already booked', async () => {
            // Simulate 6 confirmed tickets already booked, leaving 4 available_seats
            db.raw.run(
                `INSERT INTO bookings (user_id, event_id, tickets, unit_price, total_amount, status)
                 VALUES (?, ?, ?, ?, ?, 'CONFIRMED')`,
                [userId, eventId, 6, 35, 210]
            );
            db.raw.run('UPDATE events SET available_seats = 4 WHERE id = ?', [eventId]);

            // Updating another field while keeping available_seats unchanged should succeed
            const okEdit = await request(app)
                .put(`/api/events/${eventId}`)
                .set('Authorization', `Bearer ${adminToken}`)
                .send({ venue: 'Updated Theater', available_seats: 4 });
            expect(okEdit.status).toBe(200);

            // Reducing available_seats to 3 (below 6 already booked) should be rejected
            const badReduce = await request(app)
                .put(`/api/events/${eventId}`)
                .set('Authorization', `Bearer ${adminToken}`)
                .send({ available_seats: 3 });
            expect(badReduce.status).toBe(400);
            expect(badReduce.body.message).toMatch(/already booked/i);
        });

        it('should allow admin to add seats and reject invalid seat counts', async () => {
            const userAttempt = await request(app)
                .post(`/api/events/${eventId}/add-seats`)
                .set('Authorization', `Bearer ${userToken}`)
                .send({ seats: 5 });
            expect(userAttempt.status).toBe(403);

            const invalidAttempt = await request(app)
                .post(`/api/events/${eventId}/add-seats`)
                .set('Authorization', `Bearer ${adminToken}`)
                .send({ seats: 0 });
            expect(invalidAttempt.status).toBe(400);

            const addRes = await request(app)
                .post(`/api/events/${eventId}/add-seats`)
                .set('Authorization', `Bearer ${adminToken}`)
                .send({ seats: 15 });
            expect(addRes.status).toBe(200);
            expect(addRes.body.event.available_seats).toBe(25);
        });

        it('should allow admin to delete an event and forbid non-admin', async () => {
            const userAttempt = await request(app)
                .delete(`/api/events/${eventId}`)
                .set('Authorization', `Bearer ${userToken}`);
            expect(userAttempt.status).toBe(403);

            const delRes = await request(app)
                .delete(`/api/events/${eventId}`)
                .set('Authorization', `Bearer ${adminToken}`);
            expect(delRes.status).toBe(200);

            const getRes = await request(app).get(`/api/events/${eventId}`);
            expect(getRes.status).toBe(404);
        });
    });
});
