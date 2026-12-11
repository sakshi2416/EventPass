import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import EventCard from '../components/EventCard.jsx';
import BookModal from '../components/BookModal.jsx';

const INITIAL_FILTERS = {
    name: '',
    venue: '',
    category: '',
    startDate: '',
    endDate: '',
    minPrice: '',
    maxPrice: '',
    includePast: false
};

export default function HomePage() {
    const { user, token } = useAuth();
    const [events, setEvents] = useState([]);
    const [filters, setFilters] = useState(INITIAL_FILTERS);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [selectedEvent, setSelectedEvent] = useState(null);

    const loadAllEvents = useCallback(async (includePast = false) => {
        setLoading(true);
        setError('');
        try {
            const data = await api.listEvents(includePast);
            setEvents(data.events || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadAllEvents(false);
    }, [loadAllEvents]);

    async function handleSearch(e) {
        e.preventDefault();
        setLoading(true);
        setError('');
        setNotice('');

        try {
            const hasActiveFilter = Object.entries(filters).some(
                ([key, val]) => key !== 'includePast' && val !== ''
            );

            const data = hasActiveFilter
                ? await api.searchEvents(filters)
                : await api.listEvents(filters.includePast);

            setEvents(data.events || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    function handleReset() {
        setFilters(INITIAL_FILTERS);
        setNotice('');
        loadAllEvents(false);
    }

    async function handleConfirmBooking(eventId, tickets) {
        const data = await api.bookTickets(eventId, tickets, token);
        setSelectedEvent(null);
        setNotice(
            `${data.message}! ${tickets} ticket(s) reserved (Total: $${Number(data.booking.total_amount).toFixed(2)}).`
        );
        // Update available seats immediately in UI and refresh from API
        setEvents((prev) =>
            prev.map((ev) =>
                ev.id === eventId
                    ? { ...ev, available_seats: ev.available_seats - tickets }
                    : ev
            )
        );
    }

    return (
        <div className="stack-lg space-y-6">
            <section className="hero rounded-2xl shadow-lg">
                <div className="hero-content">
                    <span className="hero-pill">Live Concerts · Tech Summits · Comedy · Theater</span>
                    <h1>Book unforgettable live events in seconds.</h1>
                    <p>
                        Browse upcoming events, filter by venue, category, date, or budget, and reserve seats with instant confirmation.
                    </p>
                    <div className="hero-actions">
                        <a href="#events-section" className="btn btn-primary">
                            Explore Events
                        </a>
                        {!user ? (
                            <Link to="/register" className="btn btn-secondary">
                                Create Free Account
                            </Link>
                        ) : (
                            <Link to="/bookings" className="btn btn-secondary">
                                View My Bookings
                            </Link>
                        )}
                    </div>
                </div>
            </section>

            <section id="events-section" className="panel">
                <div className="section-header">
                    <div>
                        <h2>Upcoming Events</h2>
                        <p className="muted">Filter across name, venue, category, dates, and ticket price.</p>
                    </div>
                </div>

                <form onSubmit={handleSearch} className="search-grid">
                    <div className="form-group">
                        <label htmlFor="search-name">Event Name</label>
                        <input
                            id="search-name"
                            type="text"
                            placeholder="e.g. Jazz, Summit"
                            value={filters.name}
                            onChange={(e) => setFilters({ ...filters, name: e.target.value })}
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="search-venue">Venue</label>
                        <input
                            id="search-venue"
                            type="text"
                            placeholder="e.g. Grand Arena"
                            value={filters.venue}
                            onChange={(e) => setFilters({ ...filters, venue: e.target.value })}
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="search-category">Category</label>
                        <input
                            id="search-category"
                            type="text"
                            placeholder="e.g. Music, Conference"
                            value={filters.category}
                            onChange={(e) => setFilters({ ...filters, category: e.target.value })}
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="search-start">Start Date</label>
                        <input
                            id="search-start"
                            type="date"
                            value={filters.startDate}
                            onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="search-end">End Date</label>
                        <input
                            id="search-end"
                            type="date"
                            value={filters.endDate}
                            onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="search-min-price">Min Price ($)</label>
                        <input
                            id="search-min-price"
                            type="number"
                            min="0"
                            step="0.01"
                            placeholder="0"
                            value={filters.minPrice}
                            onChange={(e) => setFilters({ ...filters, minPrice: e.target.value })}
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="search-max-price">Max Price ($)</label>
                        <input
                            id="search-max-price"
                            type="number"
                            min="0"
                            step="0.01"
                            placeholder="500"
                            value={filters.maxPrice}
                            onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })}
                        />
                    </div>

                    <div className="search-actions">
                        <label className="checkbox-inline">
                            <input
                                type="checkbox"
                                checked={filters.includePast}
                                onChange={(e) => setFilters({ ...filters, includePast: e.target.checked })}
                            />
                            Include past events
                        </label>
                        <div className="btn-row">
                            <button type="submit" className="btn btn-primary">
                                Search Events
                            </button>
                            <button type="button" className="btn btn-ghost" onClick={handleReset}>
                                Reset
                            </button>
                        </div>
                    </div>
                </form>

                {notice && (
                    <div className="alert alert-success">
                        <span>{notice}</span>{' '}
                        <Link to="/bookings">View My Bookings →</Link>
                    </div>
                )}

                {error && <div className="alert alert-error">{error}</div>}

                {loading ? (
                    <div className="state-box">Loading events...</div>
                ) : events.length === 0 ? (
                    <div className="state-box">
                        <h3>No matching events found</h3>
                        <p className="muted">Try adjusting your search filters or check back soon for new events.</p>
                    </div>
                ) : (
                    <div className="events-grid">
                        {events.map((event) => (
                            <EventCard
                                key={event.id}
                                event={event}
                                onBook={(ev) => setSelectedEvent(ev)}
                            />
                        ))}
                    </div>
                )}
            </section>

            <BookModal
                event={selectedEvent}
                user={user}
                onClose={() => setSelectedEvent(null)}
                onConfirm={handleConfirmBooking}
            />
        </div>
    );
}
