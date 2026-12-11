import {
    bookTickets,
    cancelBooking,
    getUserBookings
} from '../services/booking.service.js';

export function bookTicketsHandler(req, res, next) {
    try {
        const { tickets } = req.body || {};
        const booking = bookTickets(req.db, {
            userId: req.user.id,
            eventId: req.params.id,
            tickets
        });

        return res.status(201).json({
            message: 'Tickets booked successfully',
            booking
        });
    } catch (error) {
        return next(error);
    }
}

export function getMyBookingsHandler(req, res, next) {
    try {
        const bookings = getUserBookings(req.db, req.user.id);
        return res.status(200).json({ bookings });
    } catch (error) {
        return next(error);
    }
}

export function cancelBookingHandler(req, res, next) {
    try {
        const booking = cancelBooking(req.db, {
            userId: req.user.id,
            bookingId: req.params.id
        });

        return res.status(200).json({
            message: 'Booking cancelled successfully',
            booking
        });
    } catch (error) {
        return next(error);
    }
}
