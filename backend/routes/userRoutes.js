const express = require('express');
const { getMyProfile, getMyStats, getPublicProfile } = require('../controllers/userController');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();

// IMPORTANT: Specific "/me" routes MUST come BEFORE "/:username"
router.get('/me', requireAuth, getMyProfile);
router.get('/me/stats', requireAuth, getMyStats);

// Public profile for /vault/:username (never returns email or password)
router.get('/:username', getPublicProfile);

module.exports = router;

