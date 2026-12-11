export function getJwtSecret() {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error('JWT_SECRET environment variable is not configured');
    }
    return secret;
}

export function getJwtExpiresIn() {
    return process.env.JWT_EXPIRES_IN || '7d';
}
