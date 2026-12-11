import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../config/env.js';
import { queryOne } from '../utils/dbHelpers.js';

/**
 * Verifies the Bearer JWT token and loads the current user onto req.user.
 */
export function authenticate(db) {
    return (req, res, next) => {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                message: 'Authentication required'
            });
        }

        const token = authHeader.slice(7).trim();
        if (!token) {
            return res.status(401).json({
                message: 'Authentication required'
            });
        }

        try {
            const payload = jwt.verify(token, getJwtSecret());
            const userId = Number(payload.sub);

            if (!Number.isInteger(userId)) {
                return res.status(401).json({
                    message: 'Invalid or expired token'
                });
            }

            const user = queryOne(
                db,
                'SELECT id, name, email, role FROM users WHERE id = ?',
                [userId]
            );

            if (!user) {
                return res.status(401).json({
                    message: 'User account no longer exists'
                });
            }

            req.user = user;
            req.db = db;
            return next();
        } catch {
            return res.status(401).json({
                message: 'Invalid or expired token'
            });
        }
    };
}

/**
 * Ensures the authenticated user has the 'admin' role.
 */
export function requireAdmin(req, res, next) {
    if (!req.user || req.user.role !== 'admin') {
        return res.status(403).json({
            message: 'Admin access required'
        });
    }
    return next();
}
