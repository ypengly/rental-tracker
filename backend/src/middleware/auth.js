const { verifyToken } = require('../utils/jwt');

// Verifies the JWT and attaches { id, email } to req.user.
// Every downstream query is scoped by req.user.id so a landlord
// can never see another landlord's properties, rooms, tenants, or payments.
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'Missing authentication token.' });
  }

  try {
    const decoded = verifyToken(token);
    req.user = { id: decoded.id, email: decoded.email };
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }
}

module.exports = { requireAuth };
