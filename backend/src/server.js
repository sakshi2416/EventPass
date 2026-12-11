import 'dotenv/config';
import { createApp } from './app.js';
import { createDatabase } from './config/database.js';
import { getJwtSecret, validateProductionConfig } from './config/env.js';
import { ensureAdminUser } from './services/adminSeed.service.js';

// Fail fast if required security configuration is missing or weak
if (process.env.NODE_ENV === 'production') {
    validateProductionConfig();
} else {
    getJwtSecret();
}

const db = await createDatabase(
    process.env.DATABASE_PATH || './database.sqlite'
);

if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const seedResult = await ensureAdminUser(db, {
        name: process.env.ADMIN_NAME || 'System Admin',
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD
    });

    if (seedResult.created) {
        console.log(`Initial admin account created for ${seedResult.user.email}`);
    }
}

const app = createApp(db);

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});

function shutdown() {
    server.close(() => {
        db.close();
        process.exit(0);
    });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
