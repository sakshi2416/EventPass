import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createDatabase } from '../src/config/database.js';
import { createApp } from '../src/app.js';
import { ensureAdminUser } from '../src/services/adminSeed.service.js';

describe('SQLite File Persistence Across Restarts', () => {
    beforeAll(() => {
        process.env.JWT_SECRET = 'test-jwt-secret-key';
    });

    it('persists users, events, and bookings to disk and reloads them on restart', async () => {
        const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'event-booking-persist-'));
        const dbFile = path.join(tempDir, 'test.sqlite');

        try {
            // Session 1: initialize DB file, seed admin, register user, create event, book tickets
            const db1 = await createDatabase(dbFile);
            const app1 = createApp(db1);

            await ensureAdminUser(db1, {
                name: 'Admin',
                email: 'admin@persist.test',
                password: 'AdminPassword123!'
            });

            const adminLogin = await request(app1).post('/api/auth/login').send({
                email: 'admin@persist.test',
                password: 'AdminPassword123!'
            });

            const futureDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
            const eventRes = await request(app1)
                .post('/api/events')
                .set('Authorization', `Bearer ${adminLogin.body.token}`)
                .send({
                    event_code: 'PERSIST-01',
                    name: 'Persistent Concert',
                    venue: 'Disk Arena',
                    category: 'Music',
                    event_date: futureDate,
                    price: 50,
                    available_seats: 20
                });

            await request(app1).post('/api/auth/register').send({
                name: 'Buyer',
                email: 'buyer@persist.test',
                password: 'Password123!'
            });

            const buyerLogin1 = await request(app1).post('/api/auth/login').send({
                email: 'buyer@persist.test',
                password: 'Password123!'
            });

            await request(app1)
                .post(`/api/events/${eventRes.body.event.id}/book`)
                .set('Authorization', `Bearer ${buyerLogin1.body.token}`)
                .send({ tickets: 3 });

            db1.close();
            expect(fs.existsSync(dbFile)).toBe(true);

            // Session 2: simulate server restart by reopening the same SQLite file
            const db2 = await createDatabase(dbFile);
            const app2 = createApp(db2);

            const buyerLogin2 = await request(app2).post('/api/auth/login').send({
                email: 'buyer@persist.test',
                password: 'Password123!'
            });
            expect(buyerLogin2.status).toBe(200);

            const eventsRes = await request(app2).get('/api/events');
            expect(eventsRes.body.events).toHaveLength(1);
            expect(eventsRes.body.events[0].available_seats).toBe(17);

            const bookingsRes = await request(app2)
                .get('/api/bookings/me')
                .set('Authorization', `Bearer ${buyerLogin2.body.token}`);
            expect(bookingsRes.body.bookings).toHaveLength(1);
            expect(bookingsRes.body.bookings[0].tickets).toBe(3);

            db2.close();
        } finally {
            fs.rmSync(tempDir, { recursive: true, force: true });
        }
    });
});
