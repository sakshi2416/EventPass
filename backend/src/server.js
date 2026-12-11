
import 'dotenv/config';
import { createApp } from './app.js';
import { createDatabase } from './config/database.js';

const db = await createDatabase(
    process.env.DATABASE_PATH || './database.sqlite'
);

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
