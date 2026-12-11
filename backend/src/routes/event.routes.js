import express from 'express';
import {
    addEventSeatsHandler,
    createEventHandler,
    deleteEventHandler,
    getEventByIdHandler,
    getEventsHandler,
    searchEventsHandler,
    updateEventHandler
} from '../controllers/event.controller.js';
import { bookTicketsHandler } from '../controllers/booking.controller.js';
import { authenticate, requireAdmin } from '../middleware/auth.middleware.js';

export function createEventRoutes(db) {
    const router = express.Router();

    const attachDb = (req, _res, next) => {
        req.db = db;
        next();
    };

    // Public browsing and search (/search must precede /:id)
    router.get('/', attachDb, getEventsHandler);
    router.get('/search', attachDb, searchEventsHandler);
    router.get('/:id', attachDb, getEventByIdHandler);

    // Authenticated user booking
    router.post('/:id/book', authenticate(db), bookTicketsHandler);

    // Admin event management
    router.post('/', authenticate(db), requireAdmin, createEventHandler);
    router.put('/:id', authenticate(db), requireAdmin, updateEventHandler);
    router.delete('/:id', authenticate(db), requireAdmin, deleteEventHandler);
    router.post('/:id/add-seats', authenticate(db), requireAdmin, addEventSeatsHandler);

    return router;
}
