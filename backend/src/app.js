import express from 'express';
import cors from 'cors';
import { createAuthRoutes } from './routes/auth.routes.js';

export function createApp(db) {
    const app = express();

    app.use(cors());
    app.use(express.json());

    app.get('/api/health', (req, res) => {
        res.status(200).json({
            message: 'Event Ticket Booking API is running'
        });
    });

    app.use('/api/auth', createAuthRoutes(db));

    return app;
}