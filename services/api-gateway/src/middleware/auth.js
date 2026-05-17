const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'pixelforge_jwt_secret';

/**
 * Middleware для перевірки JWT токена.
 * Публічні маршрути (auth) обходять цю перевірку.
 */
const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.userId = decoded.uid || decoded.id;
    req.userEmail = decoded.email;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }
};

module.exports = { authMiddleware };
