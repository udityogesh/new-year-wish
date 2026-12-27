/**
 * Security & Authentication Middleware
 * ------------------------------------
 * Keeps all request-checking helpers in one beginner-friendly file:
 * 1. requireAuth       – Checks JWT token from HttpOnly cookie OR Bearer header
 * 2. sanitizeInput     – Strips MongoDB operator keys ($gt, $ne, dots) to block NoSQL injection
 * 3. Rate limiters     – Protects auth and wish submission while allowing 500+ real users
 */

const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');

/**
 * 1. JWT Auth Guard
 * Reads token from HttpOnly cookie `yearbook_token` (preferred for browsers)
 * OR from `Authorization: Bearer <token>` header (handy for API testing tools).
 */
function requireAuth(req, res, next) {
  let token = req.cookies?.yearbook_token || null;

  if (!token && req.headers.authorization?.startsWith('Bearer ')) {
    token = req.headers.authorization.slice(7).trim();
  }

  if (!token) {
    return res.status(401).json({
      message: 'Please log in to continue.',
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch {
    return res.status(401).json({
      message: 'Your session has expired. Please log in again.',
    });
  }
}

/**
 * 2. Recursive NoSQL Injection Sanitizer
 * Removes keys starting with "$" or containing "." from req.body, req.query, and req.params.
 * Example: { email: { "$gt": "" } } becomes { email: {} } -> safely rejected by validation.
 */
function stripUnsafeKeys(value) {
  if (Array.isArray(value)) {
    return value.map(stripUnsafeKeys);
  }
  if (value && typeof value === 'object') {
    const clean = {};
    for (const key of Object.keys(value)) {
      if (key.startsWith('$') || key.includes('.')) {
        continue; // Drop dangerous MongoDB operator key
      }
      clean[key] = stripUnsafeKeys(value[key]);
    }
    return clean;
  }
  return value;
}

function sanitizeInput(req, _res, next) {
  if (req.body) req.body = stripUnsafeKeys(req.body);
  if (req.query) req.query = stripUnsafeKeys(req.query);
  if (req.params) req.params = stripUnsafeKeys(req.params);
  next();
}

/**
 * 3. Rate Limiters (tuned for 500+ users, including shared campus/office Wi-Fi)
 */
const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 300,            // 300 API requests per minute per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests right now. Please wait a moment and try again.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 40,                  // 40 auth attempts per 15 min per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many login or signup attempts. Please wait a few minutes and try again.' },
});

const wishSubmitLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 30,                  // 30 wish submissions per 10 min per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'You have sent several wishes quickly! Please pause for a few minutes.' },
});

module.exports = {
  requireAuth,
  sanitizeInput,
  apiLimiter,
  authLimiter,
  wishSubmitLimiter,
};

