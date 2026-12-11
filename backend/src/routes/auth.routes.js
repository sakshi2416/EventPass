import express from 'express';
import { registerUser } from '../controllers/auth.controller.js';

export function createAuthRoutes(db) {
    const router = express.Router();

    router.post('/register', (req, res) => {
        req.db = db;
        return registerUser(req, res);
    });

    return router;
}