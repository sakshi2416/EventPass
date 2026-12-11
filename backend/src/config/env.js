const INSECURE_PLACEHOLDERS = new Set([
    'replace-with-a-strong-random-secret',
    'changeme',
    'secret',
    'your-secret-key'
]);

export function getJwtSecret() {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error('JWT_SECRET environment variable is not configured');
    }

    if (process.env.NODE_ENV === 'production') {
        if (INSECURE_PLACEHOLDERS.has(secret.trim().toLowerCase())) {
            throw new Error('JWT_SECRET must not use a placeholder value in production');
        }
        if (secret.length < 32) {
            throw new Error('JWT_SECRET must be at least 32 characters long in production');
        }
    }

    return secret;
}

export function getJwtExpiresIn() {
    return process.env.JWT_EXPIRES_IN || '7d';
}

export function getCorsOptions() {
    const rawOrigin = (process.env.CORS_ORIGIN || '').trim();

    if (process.env.NODE_ENV === 'production') {
        if (!rawOrigin || rawOrigin === '*') {
            throw new Error('CORS_ORIGIN must be explicitly set (and not "*") in production');
        }
    }

    if (!rawOrigin) {
        return undefined;
    }

    const origins = rawOrigin
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);

    if (origins.length === 1) {
        return { origin: origins[0] };
    }

    return { origin: origins };
}

export function validateProductionConfig() {
    getJwtSecret();
    getCorsOptions();
}
