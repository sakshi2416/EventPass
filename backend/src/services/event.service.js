import { AppError } from '../middleware/error.middleware.js';
import { queryAll, queryOne } from '../utils/dbHelpers.js';

export function parsePositiveIntId(rawId, label = 'ID') {
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
        throw new AppError(400, `Invalid ${label}`);
    }
    return id;
}

function validateNonEmptyString(value, fieldName) {
    if (typeof value !== 'string' || !value.trim()) {
        throw new AppError(400, `${fieldName} is required`);
    }
    return value.trim();
}

function parseEventDate(value, { requireFuture = true } = {}) {
    if (typeof value !== 'string' || !value.trim()) {
        throw new AppError(400, 'Event date is required');
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
        throw new AppError(400, 'Invalid event date format');
    }
    if (requireFuture && parsed.getTime() <= Date.now()) {
        throw new AppError(400, 'Event date must be in the future');
    }
    return parsed.toISOString();
}

function parsePrice(value) {
    const num = typeof value === 'number' ? value : Number(value);
    if (value === '' || value === null || value === undefined || !Number.isFinite(num) || num < 0) {
        throw new AppError(400, 'Ticket price must be a non-negative number');
    }
    return Math.round(num * 100) / 100;
}

function parseSeatCount(value, { min = 0, label = 'Available seats' } = {}) {
    const num = typeof value === 'number' ? value : Number(value);
    if (value === '' || value === null || value === undefined || !Number.isInteger(num) || num < min) {
        throw new AppError(400, `${label} must be a whole number >= ${min}`);
    }
    return num;
}

export function listEvents(db, { includePast = false } = {}) {
    if (includePast) {
        return queryAll(db, 'SELECT * FROM events ORDER BY event_date ASC');
    }
    const nowIso = new Date().toISOString();
    return queryAll(
        db,
        'SELECT * FROM events WHERE event_date >= ? ORDER BY event_date ASC',
        [nowIso]
    );
}

export function searchEvents(db, filters = {}) {
    const conditions = [];
    const params = [];

    const includePast = filters.includePast === 'true' || filters.includePast === true;

    if (!includePast && !filters.startDate) {
        conditions.push('event_date >= ?');
        params.push(new Date().toISOString());
    }

    if (typeof filters.name === 'string' && filters.name.trim()) {
        conditions.push('LOWER(name) LIKE ?');
        params.push(`%${filters.name.trim().toLowerCase()}%`);
    }

    if (typeof filters.venue === 'string' && filters.venue.trim()) {
        conditions.push('LOWER(venue) LIKE ?');
        params.push(`%${filters.venue.trim().toLowerCase()}%`);
    }

    if (typeof filters.category === 'string' && filters.category.trim()) {
        conditions.push('LOWER(category) LIKE ?');
        params.push(`%${filters.category.trim().toLowerCase()}%`);
    }

    if (filters.startDate) {
        const start = new Date(filters.startDate);
        if (Number.isNaN(start.getTime())) {
            throw new AppError(400, 'Invalid startDate');
        }
        conditions.push('event_date >= ?');
        params.push(start.toISOString());
    }

    if (filters.endDate) {
        const rawEnd = String(filters.endDate).trim();
        const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(rawEnd);
        const end = new Date(isDateOnly ? `${rawEnd}T23:59:59.999Z` : rawEnd);
        if (Number.isNaN(end.getTime())) {
            throw new AppError(400, 'Invalid endDate');
        }
        conditions.push('event_date <= ?');
        params.push(end.toISOString());
    }

    if (filters.minPrice !== undefined && filters.minPrice !== '') {
        const minPrice = Number(filters.minPrice);
        if (!Number.isFinite(minPrice) || minPrice < 0) {
            throw new AppError(400, 'Invalid minPrice');
        }
        conditions.push('price >= ?');
        params.push(minPrice);
    }

    if (filters.maxPrice !== undefined && filters.maxPrice !== '') {
        const maxPrice = Number(filters.maxPrice);
        if (!Number.isFinite(maxPrice) || maxPrice < 0) {
            throw new AppError(400, 'Invalid maxPrice');
        }
        conditions.push('price <= ?');
        params.push(maxPrice);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    return queryAll(
        db,
        `SELECT * FROM events ${whereClause} ORDER BY event_date ASC`,
        params
    );
}

export function getEventById(db, rawId) {
    const eventId = parsePositiveIntId(rawId, 'event ID');
    const event = queryOne(db, 'SELECT * FROM events WHERE id = ?', [eventId]);
    if (!event) {
        throw new AppError(404, 'Event not found');
    }
    return event;
}

export function createEvent(db, payload = {}) {
    const eventCode = validateNonEmptyString(payload.event_code, 'Event code').toUpperCase();
    const name = validateNonEmptyString(payload.name, 'Event name');
    const venue = validateNonEmptyString(payload.venue, 'Venue');
    const category = validateNonEmptyString(payload.category, 'Category');
    const eventDate = parseEventDate(payload.event_date, { requireFuture: true });
    const price = parsePrice(payload.price);
    const availableSeats = parseSeatCount(payload.available_seats, { min: 0 });

    const duplicate = queryOne(
        db,
        'SELECT id FROM events WHERE event_code = ?',
        [eventCode]
    );
    if (duplicate) {
        throw new AppError(409, 'Event code already exists');
    }

    db.raw.run(
        `INSERT INTO events (event_code, name, venue, category, event_date, price, available_seats)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [eventCode, name, venue, category, eventDate, price, availableSeats]
    );
    db.save();

    return queryOne(db, 'SELECT * FROM events WHERE event_code = ?', [eventCode]);
}

export function updateEvent(db, rawId, payload = {}) {
    const existing = getEventById(db, rawId);

    const eventCode =
        payload.event_code !== undefined
            ? validateNonEmptyString(payload.event_code, 'Event code').toUpperCase()
            : existing.event_code;
    const name =
        payload.name !== undefined
            ? validateNonEmptyString(payload.name, 'Event name')
            : existing.name;
    const venue =
        payload.venue !== undefined
            ? validateNonEmptyString(payload.venue, 'Venue')
            : existing.venue;
    const category =
        payload.category !== undefined
            ? validateNonEmptyString(payload.category, 'Category')
            : existing.category;
    const eventDate =
        payload.event_date !== undefined
            ? parseEventDate(payload.event_date, { requireFuture: true })
            : existing.event_date;
    const price =
        payload.price !== undefined ? parsePrice(payload.price) : existing.price;
    const availableSeats =
        payload.available_seats !== undefined
            ? parseSeatCount(payload.available_seats, { min: 0 })
            : existing.available_seats;

    if (eventCode !== existing.event_code) {
        const duplicate = queryOne(
            db,
            'SELECT id FROM events WHERE event_code = ? AND id != ?',
            [eventCode, existing.id]
        );
        if (duplicate) {
            throw new AppError(409, 'Event code already exists');
        }
    }

    if (availableSeats !== existing.available_seats) {
        const bookedRow = queryOne(
            db,
            "SELECT COALESCE(SUM(tickets), 0) AS booked FROM bookings WHERE event_id = ? AND status = 'CONFIRMED'",
            [existing.id]
        );
        const bookedSeats = bookedRow ? bookedRow.booked : 0;

        if (availableSeats < bookedSeats) {
            throw new AppError(
                400,
                `Cannot reduce available seats below the number already booked (${bookedSeats})`
            );
        }
    }

    db.raw.run(
        `UPDATE events
         SET event_code = ?, name = ?, venue = ?, category = ?, event_date = ?, price = ?, available_seats = ?
         WHERE id = ?`,
        [eventCode, name, venue, category, eventDate, price, availableSeats, existing.id]
    );
    db.save();

    return getEventById(db, existing.id);
}

export function deleteEvent(db, rawId) {
    const existing = getEventById(db, rawId);
    db.raw.run('DELETE FROM events WHERE id = ?', [existing.id]);
    db.save();
    return existing;
}

export function addEventSeats(db, rawId, payload = {}) {
    const existing = getEventById(db, rawId);
    const seatsToAdd = parseSeatCount(payload.seats, { min: 1, label: 'Seats to add' });

    db.raw.run(
        'UPDATE events SET available_seats = available_seats + ? WHERE id = ?',
        [seatsToAdd, existing.id]
    );
    db.save();

    return getEventById(db, existing.id);
}
