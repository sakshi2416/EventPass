import express from 'express';
import {
    cancelBookingHandler,
    getMyBookingsHandler
} from '../controllers/booking.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

export function createBookingRoutes(db) {
    const router = express.Router();

    router.get('/me', authenticate(db), getMyBookingsHandler);
    router.post('/:id/cancel', authenticate(db), cancelBookingHandler);

    return router;
}
