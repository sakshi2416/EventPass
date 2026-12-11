import 'dotenv/config';
import { createDatabase } from '../config/database.js';
import { ensureAdminUser } from '../services/adminSeed.service.js';

const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;
const name = process.env.ADMIN_NAME || 'System Admin';

if (!email || !password) {
    console.error('Please set ADMIN_EMAIL and ADMIN_PASSWORD in your environment or .env file.');
    process.exit(1);
}

const db = await createDatabase(process.env.DATABASE_PATH || './database.sqlite');

try {
    const result = await ensureAdminUser(db, { name, email, password });
    if (result.created) {
        console.log(`Admin user created: ${result.user.email}`);
    } else {
        console.log(`Admin user already exists: ${result.user.email} (role: ${result.user.role})`);
    }
} finally {
    db.close();
}
