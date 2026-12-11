import express from 'express';
import cors from 'cors';
import { createAuthRoutes } from './routes/auth.routes.js';
import { createEventRoutes } from './routes/event.routes.js';
import { createBookingRoutes } from './routes/booking.routes.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';

export function createApp(db) {
    const app = express();

    const allowedOrigin = process.env.CORS_ORIGIN;
    app.use(cors(allowedOrigin ? { origin: allowedOrigin } : undefined));
    app.use(express.json());

    app.get('/api/health', (req, res) => {
        res.status(200).json({
            status: 'ok',
            message: 'Event Ticket Booking API is running'
        });
    });

    app.use('/api/auth', createAuthRoutes(db));
    app.use('/api/events', createEventRoutes(db));
    app.use('/api/bookings', createBookingRoutes(db));

    app.use(notFoundHandler);
    app.use(errorHandler);

    return app;
}
