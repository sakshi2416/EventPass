const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

async function request(path, { method = 'GET', body, token } = {}) {
    const headers = {};
    if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
    }
    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.message || `Request failed (${response.status})`);
    }

    return data;
}

export const api = {
    register: (payload) => request('/api/auth/register', { method: 'POST', body: payload }),
    login: (payload) => request('/api/auth/login', { method: 'POST', body: payload }),
    getMe: (token) => request('/api/auth/me', { token }),

    listEvents: (includePast = false) =>
        request(`/api/events${includePast ? '?includePast=true' : ''}`),
    searchEvents: (params) => {
        const query = new URLSearchParams();
        Object.entries(params).forEach(([key, value]) => {
            if (value !== '' && value !== undefined && value !== null && value !== false) {
                query.set(key, String(value));
            }
        });
        return request(`/api/events/search?${query.toString()}`);
    },
    createEvent: (payload, token) =>
        request('/api/events', { method: 'POST', body: payload, token }),
    updateEvent: (id, payload, token) =>
        request(`/api/events/${id}`, { method: 'PUT', body: payload, token }),
    deleteEvent: (id, token) =>
        request(`/api/events/${id}`, { method: 'DELETE', token }),
    addSeats: (id, seats, token) =>
        request(`/api/events/${id}/add-seats`, { method: 'POST', body: { seats }, token }),

    bookTickets: (eventId, tickets, token) =>
        request(`/api/events/${eventId}/book`, { method: 'POST', body: { tickets }, token }),
    getMyBookings: (token) => request('/api/bookings/me', { token }),
    cancelBooking: (bookingId, token) =>
        request(`/api/bookings/${bookingId}/cancel`, { method: 'POST', token })
};
