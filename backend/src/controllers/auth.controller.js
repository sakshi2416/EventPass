import bcrypt from 'bcryptjs';

export async function registerUser(req, res) {
    try {
        const { name, email, password } = req.body;

        // Validate required fields
        if (!name || !email || !password) {
            return res.status(400).json({
                message: 'Name, email and password are required'
            });
        }

        const cleanName = name.trim();
        const cleanEmail = email.trim().toLowerCase();

        if (!cleanName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            return res.status(400).json({
                message: 'Please provide a valid name and email'
            });
        }

        if (typeof password !== 'string' || password.length < 8) {
            return res.status(400).json({
                message: 'Password must be at least 8 characters long'
            });
        }

        // Check whether email already exists
        const statement = req.db.raw.prepare(
            'SELECT id FROM users WHERE email = ?'
        );

        statement.bind([cleanEmail]);
        const emailExists = statement.step();
        statement.free();

        if (emailExists) {
            return res.status(409).json({
                message: 'Email already registered'
            });
        }

        // Hash password before saving
        const passwordHash = await bcrypt.hash(password, 10);

        req.db.raw.run(
            `INSERT INTO users (name, email, password_hash)
       VALUES (?, ?, ?)`,
            [cleanName, cleanEmail, passwordHash]
        );

        req.db.save();

        const result = req.db.raw.exec(
            'SELECT id, name, email, role FROM users WHERE email = ?',
            [cleanEmail]
        );

        const user = result[0].values[0];

        return res.status(201).json({
            message: 'User registered successfully',
            user: {
                id: user[0],
                name: user[1],
                email: user[2],
                role: user[3]
            }
        });
    } catch (error) {
        console.error('Registration error:', error);

        return res.status(500).json({
            message: 'Internal server error'
        });
    }
}