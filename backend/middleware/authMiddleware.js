const jwt = require('jsonwebtoken');

// In-memory revoked token set for clean logout invalidation
const revokedTokens = new Set();

function revokeToken(rawToken) {
  if (rawToken) {
    revokedTokens.add(rawToken);
  }
}

function authenticateJWT(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication required. Please log in.' });
  }

  const token = authHeader.slice(7).trim();
  if (!token || revokedTokens.has(token)) {
    return res.status(401).json({ message: 'Session expired or logged out. Please log in again.' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'curate_dev_secret');
    req.user = decoded;
    req.rawToken = token;
    return next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired token. Please log in again.' });
  }
}

function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'Access denied. You do not have permission to access this resource.'
      });
    }
    return next();
  };
}

module.exports = {
  authenticateJWT,
  authorizeRoles,
  revokeToken
};
