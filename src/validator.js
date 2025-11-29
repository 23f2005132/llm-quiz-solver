/**
 * Validates incoming quiz requests
 */
function validateRequest(body) {
    // Check required fields
    if (!body.email || !body.secret || !body.url) {
        return {
            valid: false,
            error: 'Missing required fields: email, secret, url'
        };
    }

    // Verify secret
    if (body.secret !== process.env.SECRET) {
        return {
            valid: false,
            error: 'Invalid secret'
        };
    }

    // Verify email matches
    if (body.email !== process.env.EMAIL) {
        return {
            valid: false,
            error: 'Email mismatch'
        };
    }

    return { valid: true };
}

module.exports = { validateRequest };
