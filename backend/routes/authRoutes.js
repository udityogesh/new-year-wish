const express = require('express');
const { register, login, logout, getMe, forgotPassword } = require('../controllers/authController');
const { requireAuth, authLimiter } = require('../middleware/authMiddleware');

const router = express.Router();

// Public auth routes (protected by rate limiter)
router.post('/register', authLimiter, register);
router.post('/login', authLimiter, login);
router.post('/logout', logout);
router.post('/forgot-password', authLimiter, forgotPassword);

// Protected route to check current logged-in user
router.get('/me', requireAuth, getMe);

module.exports = router;

