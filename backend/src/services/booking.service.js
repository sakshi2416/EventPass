import { AppError } from '../middleware/error.middleware.js';
import { queryAll, queryOne } from '../utils/dbHelpers.js';
import { parsePositiveIntId } from './event.service.js';

function runInTransaction(db, work) {
    db.raw.run('BEGIN TRANSACTION');
    try {
        const result = work();
        db.raw.run('COMMIT');
        db.save();
        return result;
    } catch (error) {
        try {
            db.raw.run('ROLLBACK');
        } catch {
            // Ignore rollback errors if transaction was not active
        }
        throw error;
    }
}

export function bookTickets(db, { userId, eventId: rawEventId, tickets }) {
    const eventId = parsePositiveIntId(rawEventId, 'event ID');

    if (typeof tickets !== 'number' || !Number.isInteger(tickets) || tickets < 1) {
        throw new AppError(400, 'Tickets must be a whole number greater than or equal to 1');
    }

    const bookingId = runInTransaction(db, () => {
        const event = queryOne(db, 'SELECT * FROM events WHERE id = ?', [eventId]);
        if (!event) {
            throw new AppError(404, 'Event not found');
        }

        if (new Date(event.event_date).getTime() <= Date.now()) {
            throw new AppError(400, 'Cannot book tickets for a past event');
        }

        // Atomic seat decrement guards against negative seats or overbooking
        db.raw.run(
            `UPDATE events
             SET available_seats = available_seats - ?
             WHERE id = ? AND available_seats >= ?`,
            [tickets, eventId, tickets]
        );

        if (db.raw.getRowsModified() !== 1) {
            throw new AppError(400, 'Not enough available seats for this booking');
        }

        const unitPrice = event.price;
        const totalAmount = Math.round(unitPrice * tickets * 100) / 100;

        db.raw.run(
            `INSERT INTO bookings (user_id, event_id, tickets, unit_price, total_amount, status)
             VALUES (?, ?, ?, ?, ?, 'CONFIRMED')`,
            [userId, eventId, tickets, unitPrice, totalAmount]
        );

        const row = queryOne(db, 'SELECT last_insert_rowid() AS id');
        return row.id;
    });

    return queryOne(db, 'SELECT * FROM bookings WHERE id = ?', [bookingId]);
}

export function getUserBookings(db, userId) {
    return queryAll(
        db,
        `SELECT
            b.id,
            b.user_id,
            b.event_id,
            b.tickets,
            b.unit_price,
            b.total_amount,
            b.status,
            b.created_at,
            e.event_code,
            e.name AS event_name,
            e.venue,
            e.category,
            e.event_date
         FROM bookings b
         JOIN events e ON e.id = b.event_id
         WHERE b.user_id = ?
         ORDER BY b.created_at DESC, b.id DESC`,
        [userId]
    );
}

export function cancelBooking(db, { userId, bookingId: rawBookingId }) {
    const bookingId = parsePositiveIntId(rawBookingId, 'booking ID');

    runInTransaction(db, () => {
        const booking = queryOne(
            db,
            `SELECT b.*, e.event_date
             FROM bookings b
             JOIN events e ON e.id = b.event_id
             WHERE b.id = ?`,
            [bookingId]
        );

        if (!booking) {
            throw new AppError(404, 'Booking not found');
        }

        if (booking.user_id !== userId) {
            throw new AppError(403, 'You are not authorized to cancel this booking');
        }

        if (booking.status === 'CANCELLED') {
            throw new AppError(400, 'Booking is already cancelled');
        }

        if (new Date(booking.event_date).getTime() <= Date.now()) {
            throw new AppError(400, 'Cannot cancel a booking after the event has started');
        }

        db.raw.run(
            `UPDATE bookings
             SET status = 'CANCELLED'
             WHERE id = ? AND status = 'CONFIRMED'`,
            [bookingId]
        );

        if (db.raw.getRowsModified() !== 1) {
            throw new AppError(400, 'Booking is already cancelled');
        }

        db.raw.run(
            'UPDATE events SET available_seats = available_seats + ? WHERE id = ?',
            [booking.tickets, booking.event_id]
        );
    });

    return queryOne(db, 'SELECT * FROM bookings WHERE id = ?', [bookingId]);
}
