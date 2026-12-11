import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDateTime } from './EventCard.jsx';

export default function BookModal({ event, user, onClose, onConfirm }) {
    const [tickets, setTickets] = useState(1);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    if (!event) return null;

    const total = (Number(event.price) * (Number(tickets) || 0)).toFixed(2);

    async function handleSubmit(e) {
        e.preventDefault();
        setError('');

        const qty = Number(tickets);
        if (!Number.isInteger(qty) || qty < 1) {
            setError('Please enter a whole number of tickets (at least 1).');
            return;
        }
        if (qty > event.available_seats) {
            setError(`Only ${event.available_seats} seat(s) remaining.`);
            return;
        }

        setSubmitting(true);
        try {
            await onConfirm(event.id, qty);
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className="modal-backdrop backdrop-blur-xs" role="dialog" aria-modal="true" aria-labelledby="book-modal-title">
            <div className="modal-card rounded-2xl bg-white p-6 shadow-xl">
                <div className="modal-header">
                    <h2 id="book-modal-title">Book Tickets</h2>
                    <button type="button" className="icon-btn" aria-label="Close modal" onClick={onClose}>
                        ✕
                    </button>
                </div>

                <div className="modal-event-summary">
                    <h3>{event.name}</h3>
                    <p>{event.venue} · {formatDateTime(event.event_date)}</p>
                    <p>
                        <strong>${Number(event.price).toFixed(2)}</strong> per ticket ·{' '}
                        <span>{event.available_seats} seats available</span>
                    </p>
                </div>

                {!user ? (
                    <div className="alert alert-info">
                        Please <Link to="/login">sign in</Link> or <Link to="/register">create an account</Link> to complete your booking.
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="stack">
                        {error && <div className="alert alert-error">{error}</div>}

                        <div className="form-group">
                            <label htmlFor="book-tickets-qty">Number of Tickets</label>
                            <input
                                id="book-tickets-qty"
                                type="number"
                                min="1"
                                max={event.available_seats}
                                step="1"
                                value={tickets}
                                onChange={(e) => setTickets(e.target.value)}
                                required
                            />
                        </div>

                        <div className="booking-total-bar">
                            <span>Total Amount</span>
                            <strong>${total}</strong>
                        </div>

                        <div className="modal-actions">
                            <button type="button" className="btn btn-ghost" onClick={onClose}>
                                Cancel
                            </button>
                            <button type="submit" className="btn btn-primary" disabled={submitting}>
                                {submitting ? 'Booking...' : 'Confirm Booking'}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}
