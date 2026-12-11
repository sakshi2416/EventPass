import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatDateTime } from '../components/EventCard.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';

export default function MyBookingsPage() {
    const { token } = useAuth();
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [bookingToCancel, setBookingToCancel] = useState(null);
    const [cancelling, setCancelling] = useState(false);

    const loadBookings = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const data = await api.getMyBookings(token);
            setBookings(data.bookings || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [token]);

    useEffect(() => {
        if (token) {
            loadBookings();
        }
    }, [token, loadBookings]);

    async function handleConfirmCancel() {
        if (!bookingToCancel) return;
        setCancelling(true);
        setError('');
        setNotice('');
        try {
            const data = await api.cancelBooking(bookingToCancel.id, token);
            setBookings((prev) =>
                prev.map((item) =>
                    item.id === bookingToCancel.id ? { ...item, status: data.booking.status } : item
                )
            );
            setNotice('Booking cancelled and seats restored.');
            setBookingToCancel(null);
        } catch (err) {
            setError(err.message);
            setBookingToCancel(null);
        } finally {
            setCancelling(false);
        }
    }

    return (
        <div className="stack-lg space-y-6">
            <div className="panel rounded-2xl bg-white p-6 shadow-xs">
                <div className="section-header">
                    <div>
                        <h1>My Bookings</h1>
                        <p className="muted">Review your ticket reservations and cancel before an event starts.</p>
                    </div>
                    <Link to="/" className="btn btn-secondary">
                        Browse Events
                    </Link>
                </div>

                {notice && <div className="alert alert-success">{notice}</div>}
                {error && <div className="alert alert-error">{error}</div>}

                {loading ? (
                    <div className="state-box">Loading your bookings...</div>
                ) : bookings.length === 0 ? (
                    <div className="state-box">
                        <h3>No bookings yet</h3>
                        <p className="muted">Explore upcoming events and reserve your first tickets!</p>
                        <Link to="/" className="btn btn-primary">
                            Find Events
                        </Link>
                    </div>
                ) : (
                    <div className="bookings-list">
                        {bookings.map((booking) => {
                            const eventStarted = new Date(booking.event_date).getTime() <= Date.now();
                            const canCancel = booking.status === 'CONFIRMED' && !eventStarted;

                            return (
                                <article key={booking.id} className="booking-card">
                                    <div className="booking-main">
                                        <div className="booking-badges">
                                            <span
                                                className={`badge ${
                                                    booking.status === 'CONFIRMED'
                                                        ? 'badge-confirmed'
                                                        : 'badge-cancelled'
                                                }`}
                                            >
                                                {booking.status}
                                            </span>
                                            <span className="event-code">{booking.event_code}</span>
                                        </div>

                                        <h3>{booking.event_name}</h3>
                                        <p className="muted">
                                            {booking.venue} · {booking.category} · {formatDateTime(booking.event_date)}
                                        </p>
                                    </div>

                                    <div className="booking-side">
                                        <div className="booking-numbers">
                                            <div>
                                                <span className="muted">Tickets</span>
                                                <strong>{booking.tickets}</strong>
                                            </div>
                                            <div>
                                                <span className="muted">Total</span>
                                                <strong>${Number(booking.total_amount).toFixed(2)}</strong>
                                            </div>
                                        </div>

                                        {canCancel ? (
                                            <button
                                                type="button"
                                                className="btn btn-danger-outline"
                                                onClick={() => setBookingToCancel(booking)}
                                            >
                                                Cancel Booking
                                            </button>
                                        ) : booking.status === 'CONFIRMED' && eventStarted ? (
                                            <span className="muted small-note">Event started</span>
                                        ) : null}
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}
            </div>

            <ConfirmDialog
                open={Boolean(bookingToCancel)}
                title="Cancel Ticket Booking"
                message={
                    bookingToCancel
                        ? `Are you sure you want to cancel your ${bookingToCancel.tickets} ticket(s) for "${bookingToCancel.event_name}"?`
                        : ''
                }
                confirmLabel="Yes, Cancel Booking"
                busy={cancelling}
                onCancel={() => setBookingToCancel(null)}
                onConfirm={handleConfirmCancel}
            />
        </div>
    );
}
