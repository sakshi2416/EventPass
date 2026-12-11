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