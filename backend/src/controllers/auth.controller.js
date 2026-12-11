import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getJwtExpiresIn, getJwtSecret } from '../config/env.js';
import { queryOne } from '../utils/dbHelpers.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function registerUser(req, res, next) {
    try {
        const { name, email, password } = req.body || {};

        if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
            return res.status(400).json({
                message: 'Name, email and password are required'
            });
        }

        const cleanName = name.trim();
        const cleanEmail = email.trim().toLowerCase();

        if (!cleanName || !EMAIL_REGEX.test(cleanEmail)) {
            return res.status(400).json({
                message: 'Please provide a valid name and email'
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                message: 'Password must be at least 8 characters long'
            });
        }

        const existingUser = queryOne(
            req.db,
            'SELECT id FROM users WHERE email = ?',
            [cleanEmail]
        );

        if (existingUser) {
            return res.status(409).json({
                message: 'Email already registered'
            });
        }

        const passwordHash = await bcrypt.hash(password, 10);

        req.db.raw.run(
            `INSERT INTO users (name, email, password_hash, role)
             VALUES (?, ?, ?, 'user')`,
            [cleanName, cleanEmail, passwordHash]
        );

        req.db.save();

        const user = queryOne(
            req.db,
            'SELECT id, name, email, role FROM users WHERE email = ?',
            [cleanEmail]
        );

        return res.status(201).json({
            message: 'User registered successfully',
            user
        });
    } catch (error) {
        return next(error);
    }
}

export async function loginUser(req, res, next) {
    try {
        const { email, password } = req.body || {};

        if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
            return res.status(400).json({
                message: 'Email and password are required'
            });
        }

        const cleanEmail = email.trim().toLowerCase();

        const user = queryOne(
            req.db,
            'SELECT id, name, email, role, password_hash FROM users WHERE email = ?',
            [cleanEmail]
        );

        if (!user) {
            return res.status(401).json({
                message: 'Invalid email or password'
            });
        }

        const passwordMatches = await bcrypt.compare(password, user.password_hash);
        if (!passwordMatches) {
            return res.status(401).json({
                message: 'Invalid email or password'
            });
        }

        const token = jwt.sign(
            { sub: user.id, role: user.role },
            getJwtSecret(),
            { expiresIn: getJwtExpiresIn() }
        );

        return res.status(200).json({
            message: 'Login successful',
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        return next(error);
    }
}

export function getCurrentUser(req, res) {
    return res.status(200).json({
        user: req.user
    });
}
