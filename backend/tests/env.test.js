import { describe, it, expect, afterEach } from 'vitest';
import { getCorsOptions, getJwtSecret, validateProductionConfig } from '../src/config/env.js';

describe('Environment & Production Security Configuration', () => {
    const originalEnv = { ...process.env };

    afterEach(() => {
        process.env = { ...originalEnv };
    });

    it('requires a strong non-placeholder JWT_SECRET in production', () => {
        process.env.NODE_ENV = 'production';
        process.env.JWT_SECRET = 'short';
        expect(() => getJwtSecret()).toThrow(/32 characters/i);

        process.env.JWT_SECRET = 'replace-with-a-strong-random-secret';
        expect(() => getJwtSecret()).toThrow(/placeholder/i);

        process.env.JWT_SECRET = 'a'.repeat(32);
        expect(getJwtSecret()).toBe('a'.repeat(32));
    });

    it('requires an explicit non-wildcard CORS_ORIGIN in production', () => {
        process.env.NODE_ENV = 'production';
        delete process.env.CORS_ORIGIN;
        expect(() => getCorsOptions()).toThrow(/CORS_ORIGIN/i);

        process.env.CORS_ORIGIN = '*';
        expect(() => getCorsOptions()).toThrow(/CORS_ORIGIN/i);

        process.env.CORS_ORIGIN = 'https://eventpass.example.com, https://admin.example.com';
        expect(getCorsOptions()).toEqual({
            origin: ['https://eventpass.example.com', 'https://admin.example.com']
        });
    });

    it('validates both JWT_SECRET and CORS_ORIGIN together in production', () => {
        process.env.NODE_ENV = 'production';
        process.env.JWT_SECRET = 'super-secure-production-secret-key-12345';
        process.env.CORS_ORIGIN = 'https://eventpass.example.com';

        expect(() => validateProductionConfig()).not.toThrow();
    });
});
