import {
    addEventSeats,
    createEvent,
    deleteEvent,
    getEventById,
    listEvents,
    searchEvents,
    updateEvent
} from '../services/event.service.js';

export function getEventsHandler(req, res, next) {
    try {
        const includePast = req.query.includePast === 'true';
        const events = listEvents(req.db, { includePast });
        return res.status(200).json({ events });
    } catch (error) {
        return next(error);
    }
}

export function searchEventsHandler(req, res, next) {
    try {
        const events = searchEvents(req.db, req.query);
        return res.status(200).json({ events });
    } catch (error) {
        return next(error);
    }
}

export function getEventByIdHandler(req, res, next) {
    try {
        const event = getEventById(req.db, req.params.id);
        return res.status(200).json({ event });
    } catch (error) {
        return next(error);
    }
}

export function createEventHandler(req, res, next) {
    try {
        const event = createEvent(req.db, req.body);
        return res.status(201).json({
            message: 'Event created successfully',
            event
        });
    } catch (error) {
        return next(error);
    }
}

export function updateEventHandler(req, res, next) {
    try {
        const event = updateEvent(req.db, req.params.id, req.body);
        return res.status(200).json({
            message: 'Event updated successfully',
            event
        });
    } catch (error) {
        return next(error);
    }
}

export function deleteEventHandler(req, res, next) {
    try {
        deleteEvent(req.db, req.params.id);
        return res.status(200).json({
            message: 'Event deleted successfully'
        });
    } catch (error) {
        return next(error);
    }
}

export function addEventSeatsHandler(req, res, next) {
    try {
        const event = addEventSeats(req.db, req.params.id, req.body);
        return res.status(200).json({
            message: 'Seats added successfully',
            event
        });
    } catch (error) {
        return next(error);
    }
}
