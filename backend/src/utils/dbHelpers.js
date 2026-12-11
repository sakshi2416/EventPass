/**
 * Run a parameterized SELECT query and return the first matching row as an object,
 * or null if no rows match.
 */
export function queryOne(db, sql, params = []) {
    const statement = db.raw.prepare(sql);
    try {
        statement.bind(params);
        if (!statement.step()) {
            return null;
        }
        return statement.getAsObject();
    } finally {
        statement.free();
    }
}

/**
 * Run a parameterized SELECT query and return all matching rows as plain objects.
 */
export function queryAll(db, sql, params = []) {
    const statement = db.raw.prepare(sql);
    try {
        statement.bind(params);
        const rows = [];
        while (statement.step()) {
            rows.push(statement.getAsObject());
        }
        return rows;
    } finally {
        statement.free();
    }
}
