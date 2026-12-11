import { describe, it, expect } from 'vitest';
import { createDatabase } from '../src/config/database.js';

describe('Database check', () => {
    it('should create and close an in-memory database', async () => {
        const db = await createDatabase(':memory:');

        expect(db).toBeTruthy();
        expect(db.raw).toBeTruthy();

        const result = db.raw.exec('SELECT 1 AS result');

        expect(result[0].values[0][0]).toBe(1);

        db.close();
    });
});