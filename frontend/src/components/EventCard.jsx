export function formatDateTime(isoString) {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return isoString;
    return date.toLocaleString(undefined, {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

export default function EventCard({ event, onBook }) {
    const isPast = new Date(event.event_date).getTime() <= Date.now();
    const isSoldOut = event.available_seats <= 0;
    const isDisabled = isPast || isSoldOut;

    let buttonLabel = 'Book Tickets';
    if (isPast) buttonLabel = 'Event Ended';
    else if (isSoldOut) buttonLabel = 'Sold Out';

    return (
        <article className={`event-card rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition ${isDisabled ? 'event-card-muted' : ''}`}>
            <div className="event-card-top">
                <span className="badge badge-category">{event.category}</span>
                <span className="event-code">{event.event_code}</span>
            </div>

            <h3 className="event-title">{event.name}</h3>

            <dl className="event-meta">
                <div>
                    <dt>Venue</dt>
                    <dd>{event.venue}</dd>
                </div>
                <div>
                    <dt>Date & Time</dt>
                    <dd>{formatDateTime(event.event_date)}</dd>
                </div>
            </dl>

            <div className="event-card-footer">
                <div>
                    <div className="event-price">${Number(event.price).toFixed(2)}</div>
                    <div className={`seats-left ${isSoldOut ? 'seats-empty' : ''}`}>
                        {isSoldOut ? '0 seats left' : `${event.available_seats} seats available`}
                    </div>
                </div>

                <button
                    type="button"
                    className={`btn ${isDisabled ? 'btn-disabled' : 'btn-primary'}`}
                    disabled={isDisabled}
                    onClick={() => onBook(event)}
                >
                    {buttonLabel}
                </button>
            </div>
        </article>
    );
}
