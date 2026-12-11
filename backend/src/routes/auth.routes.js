import express from 'express';
import { getCurrentUser, loginUser, registerUser } from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

export function createAuthRoutes(db) {
    const router = express.Router();

    const attachDb = (req, _res, next) => {
        req.db = db;
        next();
    };

    router.post('/register', attachDb, registerUser);
    router.post('/login', attachDb, loginUser);
    router.get('/me', authenticate(db), getCurrentUser);

    return router;
}
