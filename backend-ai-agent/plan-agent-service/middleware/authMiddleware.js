const jwt = require('jsonwebtoken');

module.exports = (req, res, next) => {
  const authHeader = req.headers.authorization;
  console.log(`[AUTH-MIDDLEWARE] Authorization Header: ${authHeader}`);

  if (!authHeader) {
    console.log('[AUTH-MIDDLEWARE] No token provided');
    return res.status(401).json({ error: 'No token provided' });
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    console.log('[AUTH-MIDDLEWARE] Invalid token format');
    return res.status(401).json({ error: 'Invalid token format' });
  }

  const token = parts[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'supersecret123');
    console.log('[AUTH-MIDDLEWARE] Token decoded:', decoded);
    req.user = decoded;
    next();
  } catch (err) {
    console.error('[AUTH-MIDDLEWARE] Invalid token:', err.message);
    return res.status(401).json({ error: 'Invalid token', detail: err.message });
  }
};