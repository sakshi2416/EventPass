import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatDateTime } from '../components/EventCard.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';

const EMPTY_FORM = {
    event_code: '',
    name: '',
    venue: '',
    category: '',
    event_date: '',
    price: '',
    available_seats: ''
};

function toLocalDateTimeInput(isoString) {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '';
    const offset = date.getTimezoneOffset() * 60000;
    return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export default function AdminDashboardPage() {
    const { token } = useAuth();
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [form, setForm] = useState(EMPTY_FORM);
    const [editingId, setEditingId] = useState(null);
    const [seatAdditions, setSeatAdditions] = useState({});
    const [eventToDelete, setEventToDelete] = useState(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    const loadEvents = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const data = await api.listEvents(true);
            setEvents(data.events || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadEvents();
    }, [loadEvents]);

    function startEdit(event) {
        setEditingId(event.id);
        setForm({
            event_code: event.event_code,
            name: event.name,
            venue: event.venue,
            category: event.category,
            event_date: toLocalDateTimeInput(event.event_date),
            price: String(event.price),
            available_seats: String(event.available_seats)
        });
        setError('');
        setNotice('');
        if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }

    function cancelEdit() {
        setEditingId(null);
        setForm(EMPTY_FORM);
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setError('');
        setNotice('');
        setBusy(true);

        try {
            const payload = {
                event_code: form.event_code.trim(),
                name: form.name.trim(),
                venue: form.venue.trim(),
                category: form.category.trim(),
                event_date: new Date(form.event_date).toISOString(),
                price: Number(form.price),
                available_seats: Number(form.available_seats)
            };

            if (editingId) {
                const data = await api.updateEvent(editingId, payload, token);
                setEvents((prev) => prev.map((ev) => (ev.id === editingId ? data.event : ev)));
                setNotice(`Updated event "${data.event.name}".`);
                cancelEdit();
            } else {
                const data = await api.createEvent(payload, token);
                setEvents((prev) => [...prev, data.event]);
                setNotice(`Created event "${data.event.name}".`);
                setForm(EMPTY_FORM);
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    async function handleAddSeats(eventId) {
        const raw = seatAdditions[eventId];
        const seats = Number(raw);
        if (!Number.isInteger(seats) || seats < 1) {
            setError('Enter a whole number of seats >= 1 to add.');
            return;
        }
        setError('');
        setNotice('');
        try {
            const data = await api.addSeats(eventId, seats, token);
            setEvents((prev) => prev.map((ev) => (ev.id === eventId ? data.event : ev)));
            setSeatAdditions((prev) => ({ ...prev, [eventId]: '' }));
            setNotice(`Added ${seats} seat(s) to "${data.event.name}".`);
        } catch (err) {
            setError(err.message);
        }
    }

    async function handleConfirmDelete() {
        if (!eventToDelete) return;
        setBusy(true);
        setError('');
        setNotice('');
        try {
            await api.deleteEvent(eventToDelete.id, token);
            setEvents((prev) => prev.filter((ev) => ev.id !== eventToDelete.id));
            setNotice(`Deleted event "${eventToDelete.name}".`);
            if (editingId === eventToDelete.id) cancelEdit();
            setEventToDelete(null);
        } catch (err) {
            setError(err.message);
            setEventToDelete(null);
        } finally {
            setBusy(false);
        }
    }

    const totalSeats = events.reduce((sum, ev) => sum + Number(ev.available_seats || 0), 0);
    const upcomingCount = events.filter((ev) => new Date(ev.event_date).getTime() > Date.now()).length;

    return (
        <div className="stack-lg space-y-6">
            <div className="section-header">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
                    <p className="muted text-slate-600">Create events, adjust capacity, and manage your catalog.</p>
                </div>
            </div>

            <div className="stats-row">
                <div className="stat-card">
                    <span className="muted">Total Events</span>
                    <strong>{events.length}</strong>
                </div>
                <div className="stat-card">
                    <span className="muted">Upcoming Events</span>
                    <strong>{upcomingCount}</strong>
                </div>
                <div className="stat-card">
                    <span className="muted">Available Seats Across Catalog</span>
                    <strong>{totalSeats}</strong>
                </div>
            </div>

            {notice && <div className="alert alert-success">{notice}</div>}
            {error && <div className="alert alert-error">{error}</div>}

            <section className="panel">
                <h2>{editingId ? 'Edit Event' : 'Create New Event'}</h2>
                <form onSubmit={handleSubmit} className="admin-form-grid">
                    <div className="form-group">
                        <label htmlFor="ev-code">Event Code</label>
                        <input
                            id="ev-code"
                            type="text"
                            placeholder="EVT-2027"
                            value={form.event_code}
                            onChange={(e) => setForm({ ...form, event_code: e.target.value })}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="ev-name">Event Name</label>
                        <input
                            id="ev-name"
                            type="text"
                            placeholder="Summer Jazz Festival"
                            value={form.name}
                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="ev-venue">Venue</label>
                        <input
                            id="ev-venue"
                            type="text"
                            placeholder="Grand Arena"
                            value={form.venue}
                            onChange={(e) => setForm({ ...form, venue: e.target.value })}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="ev-category">Category</label>
                        <input
                            id="ev-category"
                            type="text"
                            placeholder="Music"
                            value={form.category}
                            onChange={(e) => setForm({ ...form, category: e.target.value })}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="ev-date">Date & Time</label>
                        <input
                            id="ev-date"
                            type="datetime-local"
                            value={form.event_date}
                            onChange={(e) => setForm({ ...form, event_date: e.target.value })}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="ev-price">Ticket Price ($)</label>
                        <input
                            id="ev-price"
                            type="number"
                            min="0"
                            step="0.01"
                            value={form.price}
                            onChange={(e) => setForm({ ...form, price: e.target.value })}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="ev-seats">Available Seats</label>
                        <input
                            id="ev-seats"
                            type="number"
                            min="0"
                            step="1"
                            value={form.available_seats}
                            onChange={(e) => setForm({ ...form, available_seats: e.target.value })}
                            required
                        />
                    </div>

                    <div className="form-actions-end">
                        {editingId && (
                            <button type="button" className="btn btn-ghost" onClick={cancelEdit}>
                                Cancel Edit
                            </button>
                        )}
                        <button type="submit" className="btn btn-primary" disabled={busy}>
                            {busy ? 'Saving...' : editingId ? 'Save Changes' : 'Create Event'}
                        </button>
                    </div>
                </form>
            </section>

            <section className="panel">
                <h2>Manage Events</h2>
                {loading ? (
                    <div className="state-box">Loading events...</div>
                ) : events.length === 0 ? (
                    <div className="state-box">No events created yet. Use the form above to add one.</div>
                ) : (
                    <div className="table-wrap">
                        <table className="admin-table">
                            <thead>
                                <tr>
                                    <th>Code</th>
                                    <th>Event</th>
                                    <th>Venue & Category</th>
                                    <th>Date</th>
                                    <th>Price</th>
                                    <th>Seats</th>
                                    <th>Add Seats</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {events.map((ev) => (
                                    <tr key={ev.id}>
                                        <td>
                                            <span className="event-code">{ev.event_code}</span>
                                        </td>
                                        <td>
                                            <strong>{ev.name}</strong>
                                        </td>
                                        <td>
                                            {ev.venue} <span className="muted">({ev.category})</span>
                                        </td>
                                        <td>{formatDateTime(ev.event_date)}</td>
                                        <td>${Number(ev.price).toFixed(2)}</td>
                                        <td>
                                            <strong>{ev.available_seats}</strong>
                                        </td>
                                        <td>
                                            <div className="inline-seats">
                                                <input
                                                    type="number"
                                                    min="1"
                                                    step="1"
                                                    aria-label={`Add seats for ${ev.name}`}
                                                    placeholder="+10"
                                                    value={seatAdditions[ev.id] || ''}
                                                    onChange={(e) =>
                                                        setSeatAdditions((prev) => ({
                                                            ...prev,
                                                            [ev.id]: e.target.value
                                                        }))
                                                    }
                                                />
                                                <button
                                                    type="button"
                                                    className="btn btn-secondary btn-sm"
                                                    onClick={() => handleAddSeats(ev.id)}
                                                >
                                                    Add
                                                </button>
                                            </div>
                                        </td>
                                        <td>
                                            <div className="btn-row">
                                                <button
                                                    type="button"
                                                    className="btn btn-ghost btn-sm"
                                                    onClick={() => startEdit(ev)}
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn btn-danger-outline btn-sm"
                                                    onClick={() => setEventToDelete(ev)}
                                                >
                                                    Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            <ConfirmDialog
                open={Boolean(eventToDelete)}
                title="Delete Event"
                message={
                    eventToDelete
                        ? `Are you sure you want to permanently delete "${eventToDelete.name}" (${eventToDelete.event_code})?`
                        : ''
                }
                confirmLabel="Yes, Delete Event"
                busy={busy}
                onCancel={() => setEventToDelete(null)}
                onConfirm={handleConfirmDelete}
            />
        </div>
    );
}
