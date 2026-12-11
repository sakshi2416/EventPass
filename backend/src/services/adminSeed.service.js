import bcrypt from 'bcryptjs';
import { queryOne } from '../utils/dbHelpers.js';

/**
 * Idempotently creates an admin user from environment/configuration values.
 * Never exposed as a public HTTP endpoint.
 */
export async function ensureAdminUser(db, { name = 'System Admin', email, password } = {}) {
    if (!email || !password) {
        return { created: false, skipped: true };
    }

    const cleanName = String(name).trim() || 'System Admin';
    const cleanEmail = String(email).trim().toLowerCase();

    const existing = queryOne(
        db,
        'SELECT id, name, email, role FROM users WHERE email = ?',
        [cleanEmail]
    );

    if (existing) {
        return { created: false, user: existing };
    }

    const passwordHash = await bcrypt.hash(String(password), 10);

    db.raw.run(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES (?, ?, ?, 'admin')`,
        [cleanName, cleanEmail, passwordHash]
    );
    db.save();

    const createdUser = queryOne(
        db,
        'SELECT id, name, email, role FROM users WHERE email = ?',
        [cleanEmail]
    );

    return { created: true, user: createdUser };
}
