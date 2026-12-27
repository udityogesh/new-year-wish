/**
 * Authentication Controller
 * -------------------------
 * Handles Sign Up, Login, Logout, Current User check, and Forgot Password request.
 * Passwords are hashed with bcryptjs and sessions use signed JWT tokens stored
 * in an HttpOnly cookie (immune to JavaScript/XSS theft).
 */

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Reserved words that cannot be used as usernames so URLs never clash with app pages
const RESERVED_USERNAMES = new Set([
  'admin', 'administrator', 'api', 'app', 'assets', 'auth', 'css',
  'dashboard', 'demo', 'forgot', 'health', 'help', 'index', 'js',
  'login', 'logout', 'me', 'null', 'privacy', 'register', 'reset',
  'send', 'settings', 'signup', 'static', 'support', 'terms', 'tree',
  'undefined', 'user', 'users', 'vault', 'wish', 'wishes', 'yearbook',
]);

const COOKIE_NAME = 'yearbook_token';
const BCRYPT_ROUNDS = 10; // Strong security while keeping CPU fast under 500 concurrent requests

function signToken(userId) {
  return jwt.sign({ userId: String(userId) }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

function getCookieOptions() {
  const isProd = process.env.NODE_ENV === 'production';
  const secure = process.env.COOKIE_SECURE === 'true' || (isProd && process.env.COOKIE_SECURE !== 'false');
  return {
    httpOnly: true,   // JS cannot read the cookie (protects against XSS)
    sameSite: 'lax',  // Protects against CSRF while allowing normal link navigation
    secure,           // HTTPS-only in production
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in milliseconds
    path: '/',
  };
}

function formatPublicUser(user) {
  return {
    id: user._id,
    fullName: user.fullName,
    username: user.username,
    email: user.email,
    createdAt: user.createdAt,
  };
}

/**
 * POST /api/auth/register
 */
async function register(req, res, next) {
  try {
    const rawFullName = typeof req.body.fullName === 'string' ? req.body.fullName.trim() : '';
    const rawUsername = typeof req.body.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const rawEmail = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const confirmPassword = typeof req.body.confirmPassword === 'string' ? req.body.confirmPassword : password;

    // 1. Validate inputs clearly
    if (rawFullName.length < 2 || rawFullName.length > 60) {
      return res.status(400).json({ message: 'Full name must be between 2 and 60 characters.' });
    }
    if (!/^[a-z0-9_-]{3,30}$/.test(rawUsername)) {
      return res.status(400).json({
        message: 'Username must be 3–30 characters using only lowercase letters, numbers, hyphens, or underscores.',
      });
    }
    if (RESERVED_USERNAMES.has(rawUsername)) {
      return res.status(400).json({ message: 'That username is reserved. Please pick another one.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(rawEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({ message: 'Password must be between 8 and 128 characters.' });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match.' });
    }

    // 2. Check if username or email is already taken
    const existing = await User.findOne({
      $or: [{ username: rawUsername }, { email: rawEmail }],
    })
      .select('username email')
      .lean();

    if (existing) {
      if (existing.username === rawUsername) {
        return res.status(409).json({ message: 'That username is already taken. Try adding a number or year.' });
      }
      return res.status(409).json({ message: 'An account with this email already exists. Try logging in instead.' });
    }

    // 3. Hash password and save user
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await User.create({
      fullName: rawFullName,
      username: rawUsername,
      email: rawEmail,
      passwordHash,
    });

    // 4. Create JWT session cookie
    const token = signToken(user._id);
    res.cookie(COOKIE_NAME, token, getCookieOptions());

    return res.status(201).json({
      message: 'Welcome to Secret Memory Vault 2027! Your vault is ready.',
      user: formatPublicUser(user),
    });
  } catch (err) {
    if (err.code === 11000) {
      const field = err.keyPattern?.username ? 'username' : 'email';
      return res.status(409).json({
        message: field === 'username'
          ? 'That username is already taken.'
          : 'An account with this email already exists.',
      });
    }
    next(err);
  }
}

/**
 * POST /api/auth/login
 * Accepts either email OR username in `email` / `identifier` field for convenience.
 */
async function login(req, res, next) {
  try {
    const rawIdentifier =
      typeof req.body.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : typeof req.body.identifier === 'string'
          ? req.body.identifier.trim().toLowerCase()
          : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!rawIdentifier || !password) {
      return res.status(400).json({ message: 'Please enter your email (or username) and password.' });
    }

    const query = rawIdentifier.includes('@')
      ? { email: rawIdentifier }
      : { username: rawIdentifier };

    const user = await User.findOne(query).select('+passwordHash');

    if (!user) {
      return res.status(401).json({ message: 'Invalid email/username or password.' });
    }

    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) {
      return res.status(401).json({ message: 'Invalid email/username or password.' });
    }

    const token = signToken(user._id);
    res.cookie(COOKIE_NAME, token, getCookieOptions());

    return res.json({
      message: `Welcome back, ${user.fullName}!`,
      user: formatPublicUser(user),
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/auth/logout
 */
function logout(_req, res) {
  const opts = getCookieOptions();
  res.clearCookie(COOKIE_NAME, {
    httpOnly: opts.httpOnly,
    sameSite: opts.sameSite,
    secure: opts.secure,
    path: '/',
  });
  return res.json({ message: 'You have been logged out safely.' });
}

/**
 * GET /api/auth/me
 */
async function getMe(req, res, next) {
  try {
    const user = await User.findById(req.userId).lean();
    if (!user) {
      return res.status(401).json({ message: 'Account not found. Please log in again.' });
    }
    return res.json({ user: formatPublicUser(user) });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/auth/forgot-password
 * Returns a consistent, privacy-safe message so attackers cannot check which emails exist.
 * Real email sending requires connecting an SMTP provider (see README).
 */
async function forgotPassword(req, res) {
  const rawEmail = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(rawEmail)) {
    return res.status(400).json({ message: 'Please enter a valid email address.' });
  }

  return res.json({
    message:
      'If an account matches that email, a password reset link would be sent once an email service (like Resend or Nodemailer) is configured.',
    emailConfigured: false,
  });
}

module.exports = {
  register,
  login,
  logout,
  getMe,
  forgotPassword,
};

