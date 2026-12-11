import initSqlJs from 'sql.js';
import fs from 'node:fs';
import path from 'node:path';

export async function createDatabase(filename = './database.sqlite') {
    const SQL = await initSqlJs();

    let db;

    if (filename !== ':memory:' && fs.existsSync(filename)) {
        const fileBuffer = fs.readFileSync(filename);
        db = new SQL.Database(fileBuffer);
    } else {
        db = new SQL.Database();
    }

    db.run('PRAGMA foreign_keys = ON');

    db.run(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE COLLATE NOCASE,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'user'
                CHECK(role IN ('user', 'admin')),
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
    `);

    db.run(`
        CREATE TABLE IF NOT EXISTS events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            event_code TEXT NOT NULL UNIQUE COLLATE NOCASE,
            name TEXT NOT NULL,
            venue TEXT NOT NULL,
            category TEXT NOT NULL,
            event_date TEXT NOT NULL,
            price REAL NOT NULL CHECK(price >= 0),
            available_seats INTEGER NOT NULL CHECK(available_seats >= 0),
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
    `);

    db.run(`
        CREATE TABLE IF NOT EXISTS bookings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
            tickets INTEGER NOT NULL CHECK(tickets >= 1),
            unit_price REAL NOT NULL CHECK(unit_price >= 0),
            total_amount REAL NOT NULL CHECK(total_amount >= 0),
            status TEXT NOT NULL DEFAULT 'CONFIRMED'
                CHECK(status IN ('CONFIRMED', 'CANCELLED')),
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
    `);

    db.run('CREATE INDEX IF NOT EXISTS idx_events_date ON events(event_date)');
    db.run('CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id)');
    db.run('CREATE INDEX IF NOT EXISTS idx_bookings_event ON bookings(event_id)');

    function save() {
        if (filename !== ':memory:') {
            const data = db.export();
            fs.mkdirSync(path.dirname(path.resolve(filename)), { recursive: true });
            fs.writeFileSync(filename, Buffer.from(data));
        }
    }

    save();

    return {
        raw: db,
        save,
        close() {
            save();
            db.close();
        }
    };
}
