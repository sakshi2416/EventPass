import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '../src/App.jsx';

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

function mockFetchRoutes(handlers) {
    globalThis.fetch = vi.fn(async (url, options = {}) => {
        const path = String(url).replace(/^https?:\/\/[^/]+/, '');
        const method = (options.method || 'GET').toUpperCase();
        const key = `${method} ${path.split('?')[0]}`;

        for (const [pattern, handler] of Object.entries(handlers)) {
            if (key === pattern) {
                const body = options.body ? JSON.parse(options.body) : undefined;
                const result = await handler({ url: path, method, body, headers: options.headers || {} });
                return {
                    ok: result.status >= 200 && result.status < 300,
                    status: result.status,
                    json: async () => result.data
                };
            }
        }

        return {
            ok: false,
            status: 404,
            json: async () => ({ message: `Unhandled mock: ${key}` })
        };
    });
}

describe('EventPass Frontend User Interactions', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        localStorage.clear();
    });

    it('renders upcoming events, disables sold-out events, and filters via search', async () => {
        const user = userEvent.setup();
        const upcomingEvents = [
            {
                id: 1,
                event_code: 'JAZZ-01',
                name: 'Midnight Jazz',
                venue: 'Blue Hall',
                category: 'Music',
                event_date: futureDate,
                price: 50,
                available_seats: 12
            },
            {
                id: 2,
                event_code: 'SOLD-01',
                name: 'Sold Out Gala',
                venue: 'Grand Theater',
                category: 'Theater',
                event_date: futureDate,
                price: 90,
                available_seats: 0
            }
        ];

        mockFetchRoutes({
            'GET /api/events': () => ({ status: 200, data: { events: upcomingEvents } }),
            'GET /api/events/search': () => ({ status: 200, data: { events: [upcomingEvents[0]] } })
        });

        render(
            <MemoryRouter initialEntries={['/']}>
                <App />
            </MemoryRouter>
        );

        expect(await screen.findByText('Midnight Jazz')).toBeInTheDocument();
        expect(screen.getByText('Sold Out Gala')).toBeInTheDocument();

        const soldOutCard = screen.getByText('Sold Out Gala').closest('article');
        const soldOutBtn = within(soldOutCard).getByRole('button', { name: /sold out/i });
        expect(soldOutBtn).toBeDisabled();

        await user.type(screen.getByLabelText(/event name/i), 'Jazz');
        await user.click(screen.getByRole('button', { name: /search events/i }));

        await waitFor(() => {
            expect(screen.queryByText('Sold Out Gala')).not.toBeInTheDocument();
        });
        expect(screen.getByText('Midnight Jazz')).toBeInTheDocument();
    });

    it('validates registration and submits new user registration', async () => {
        const user = userEvent.setup();
        mockFetchRoutes({
            'GET /api/events': () => ({ status: 200, data: { events: [] } }),
            'POST /api/auth/register': ({ body }) => ({
                status: 201,
                data: {
                    message: 'User registered successfully',
                    user: { id: 1, name: body.name, email: body.email, role: 'user' }
                }
            })
        });

        render(
            <MemoryRouter initialEntries={['/register']}>
                <App />
            </MemoryRouter>
        );

        await user.type(screen.getByLabelText(/full name/i), 'Sakshi');
        await user.type(screen.getByLabelText(/email/i), 'sakshi@example.com');
        await user.type(screen.getByLabelText(/password/i), 'Password123!');
        await user.click(screen.getByRole('button', { name: /create account/i }));

        expect(await screen.findByText(/user registered successfully/i)).toBeInTheDocument();
    });

    it('logs in user, allows booking tickets, and cancels booking with confirmation', async () => {
        const user = userEvent.setup();
        let bookings = [];

        mockFetchRoutes({
            'GET /api/events': () => ({
                status: 200,
                data: {
                    events: [
                        {
                            id: 10,
                            event_code: 'CONF-10',
                            name: 'React Summit',
                            venue: 'Convention Center',
                            category: 'Conference',
                            event_date: futureDate,
                            price: 40,
                            available_seats: 10
                        }
                    ]
                }
            }),
            'POST /api/auth/login': () => ({
                status: 200,
                data: {
                    message: 'Login successful',
                    token: 'fake-jwt-token',
                    user: { id: 2, name: 'Alice', email: 'alice@example.com', role: 'user' }
                }
            }),
            'GET /api/auth/me': () => ({
                status: 200,
                data: { user: { id: 2, name: 'Alice', email: 'alice@example.com', role: 'user' } }
            }),
            'POST /api/events/10/book': ({ body }) => {
                bookings = [
                    {
                        id: 55,
                        user_id: 2,
                        event_id: 10,
                        tickets: body.tickets,
                        unit_price: 40,
                        total_amount: body.tickets * 40,
                        status: 'CONFIRMED',
                        created_at: new Date().toISOString(),
                        event_code: 'CONF-10',
                        event_name: 'React Summit',
                        venue: 'Convention Center',
                        category: 'Conference',
                        event_date: futureDate
                    }
                ];
                return { status: 201, data: { message: 'Tickets booked successfully', booking: bookings[0] } };
            },
            'GET /api/bookings/me': () => ({ status: 200, data: { bookings } }),
            'POST /api/bookings/55/cancel': () => {
                bookings = [{ ...bookings[0], status: 'CANCELLED' }];
                return { status: 200, data: { message: 'Booking cancelled successfully', booking: bookings[0] } };
            }
        });

        render(
            <MemoryRouter initialEntries={['/login']}>
                <App />
            </MemoryRouter>
        );

        await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
        await user.type(screen.getByLabelText(/password/i), 'Password123!');
        await user.click(screen.getByRole('button', { name: /sign in/i }));

        expect(await screen.findByText('React Summit')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /book tickets/i }));
        const qtyInput = await screen.findByLabelText(/number of tickets/i);
        await user.clear(qtyInput);
        await user.type(qtyInput, '2');
        await user.click(screen.getByRole('button', { name: /confirm booking/i }));

        expect(await screen.findByText(/tickets booked successfully/i)).toBeInTheDocument();

        await user.click(screen.getByRole('link', { name: /^my bookings$/i }));
        expect(await screen.findByText('CONFIRMED')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /cancel booking/i }));
        expect(await screen.findByText(/are you sure you want to cancel/i)).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: /yes, cancel booking/i }));

        expect(await screen.findByText('CANCELLED')).toBeInTheDocument();
    });

    it('restricts Admin Dashboard to admins and lets admins create events', async () => {
        const user = userEvent.setup();
        const eventsList = [];

        localStorage.setItem('token', 'admin-jwt');

        mockFetchRoutes({
            'GET /api/auth/me': () => ({
                status: 200,
                data: { user: { id: 1, name: 'Admin', email: 'admin@example.com', role: 'admin' } }
            }),
            'GET /api/events': () => ({ status: 200, data: { events: [...eventsList] } }),
            'POST /api/events': ({ body }) => {
                const created = { id: 99, ...body, created_at: new Date().toISOString() };
                eventsList.push(created);
                return { status: 201, data: { message: 'Event created successfully', event: created } };
            }
        });

        render(
            <MemoryRouter initialEntries={['/admin']}>
                <App />
            </MemoryRouter>
        );

        expect(await screen.findByRole('heading', { name: /admin dashboard/i })).toBeInTheDocument();

        await user.type(screen.getByLabelText(/event code/i), 'ADM-001');
        await user.type(screen.getByLabelText(/event name/i), 'Admin Gala');
        await user.type(screen.getByLabelText(/venue/i), 'City Hall');
        await user.type(screen.getByLabelText(/category/i), 'Music');
        await user.type(screen.getByLabelText(/date & time/i), '2027-08-15T19:00');
        await user.clear(screen.getByLabelText(/ticket price/i));
        await user.type(screen.getByLabelText(/ticket price/i), '55');
        await user.clear(screen.getByLabelText(/available seats/i));
        await user.type(screen.getByLabelText(/available seats/i), '120');

        await user.click(screen.getByRole('button', { name: /create event/i }));

        expect(await screen.findByText('Admin Gala')).toBeInTheDocument();
    });

    it('blocks non-admin users from accessing the Admin Dashboard', async () => {
        localStorage.setItem('token', 'user-jwt');

        mockFetchRoutes({
            'GET /api/auth/me': () => ({
                status: 200,
                data: { user: { id: 2, name: 'Regular User', email: 'user@example.com', role: 'user' } }
            })
        });

        render(
            <MemoryRouter initialEntries={['/admin']}>
                <App />
            </MemoryRouter>
        );

        expect(await screen.findByText(/access denied/i)).toBeInTheDocument();
    });

    it('lets admins add seats, edit an event, and delete an event with confirmation', async () => {
        const user = userEvent.setup();
        localStorage.setItem('token', 'admin-jwt');

        let eventRecord = {
            id: 42,
            event_code: 'AUD-42',
            name: 'Audit Concert',
            venue: 'Old Hall',
            category: 'Music',
            event_date: futureDate,
            price: 50,
            available_seats: 20
        };

        mockFetchRoutes({
            'GET /api/auth/me': () => ({
                status: 200,
                data: { user: { id: 1, name: 'Admin', email: 'admin@example.com', role: 'admin' } }
            }),
            'GET /api/events': () => ({ status: 200, data: { events: eventRecord ? [eventRecord] : [] } }),
            'POST /api/events/42/add-seats': ({ body }) => {
                eventRecord = { ...eventRecord, available_seats: eventRecord.available_seats + body.seats };
                return { status: 200, data: { message: 'Seats added successfully', event: eventRecord } };
            },
            'PUT /api/events/42': ({ body }) => {
                eventRecord = { ...eventRecord, ...body };
                return { status: 200, data: { message: 'Event updated successfully', event: eventRecord } };
            },
            'DELETE /api/events/42': () => {
                eventRecord = null;
                return { status: 200, data: { message: 'Event deleted successfully' } };
            }
        });

        render(
            <MemoryRouter initialEntries={['/admin']}>
                <App />
            </MemoryRouter>
        );

        expect(await screen.findByText('Audit Concert')).toBeInTheDocument();

        // Add 10 seats
        await user.type(screen.getByLabelText(/add seats for audit concert/i), '10');
        await user.click(screen.getByRole('button', { name: /^add$/i }));
        expect(await screen.findByText(/added 10 seat\(s\)/i)).toBeInTheDocument();
        expect(within(screen.getByRole('table')).getByText('30')).toBeInTheDocument();

        // Edit event
        await user.click(screen.getByRole('button', { name: /^edit$/i }));
        const venueInput = screen.getByLabelText(/^venue$/i);
        await user.clear(venueInput);
        await user.type(venueInput, 'New Grand Hall');
        await user.click(screen.getByRole('button', { name: /save changes/i }));
        expect(await screen.findByText(/updated event "audit concert"/i)).toBeInTheDocument();
        expect(screen.getByText(/new grand hall/i)).toBeInTheDocument();

        // Delete event with confirmation
        await user.click(screen.getByRole('button', { name: /^delete$/i }));
        expect(await screen.findByText(/permanently delete "audit concert"/i)).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: /yes, delete event/i }));
        expect(await screen.findByText(/deleted event "audit concert"/i)).toBeInTheDocument();
        expect(screen.queryByText('Audit Concert')).not.toBeInTheDocument();
    });
});
