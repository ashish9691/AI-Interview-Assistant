const sessions = new Map();

function getTokenFromRequest(req) {
    const authHeader = req.headers.authorization || '';
    if (authHeader.toLowerCase().startsWith('bearer ')) {
        return authHeader.slice(7).trim();
    }
    return req.headers['x-auth-token'] || '';
}

function getSessionFromRequest(req) {
    const token = getTokenFromRequest(req);
    if (!token) {
        return null;
    }
    return sessions.get(token) || null;
}

module.exports = {
    sessions,
    getTokenFromRequest,
    getSessionFromRequest
};
