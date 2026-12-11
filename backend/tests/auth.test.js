import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createDatabase } from '../src/config/database.js';

describe('User Registration API', () => {
    let app;
    let db;

    beforeEach(async () => {
        db = await createDatabase(':memory:');
        app = createApp(db);
    });

    afterEach(() => {
        db.close();
    });

    it('should register a new user successfully', async () => {
        const response = await request(app).post('/api/auth/register').send({
            name: 'Sakshi',
            email: 'sakshi@example.com',
            password: 'Password123!'
        });

        expect(response.status).toBe(201);
        expect(response.body.message).toBe('User registered successfully');
        expect(response.body.user.email).toBe('sakshi@example.com');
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