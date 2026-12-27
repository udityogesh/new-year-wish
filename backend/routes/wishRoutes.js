const express = require('express');
const {
  getPublicTreeWishes,
  createWish,
  getReceivedWishes,
  getWishById,
  toggleFavorite,
  deleteWish,
} = require('../controllers/wishController');
const { requireAuth, wishSubmitLimiter } = require('../middleware/authMiddleware');

const router = express.Router();

// IMPORTANT: Specific routes MUST come BEFORE "/:id" and "/:username"
router.get('/received', requireAuth, getReceivedWishes);
router.get('/vault/:username', getPublicTreeWishes);
router.get('/tree/:username', getPublicTreeWishes); // Backward-compatible alias

// Protected owner-only wish management routes
router.get('/:id', requireAuth, getWishById);
router.patch('/:id/favorite', requireAuth, toggleFavorite);
router.delete('/:id', requireAuth, deleteWish);

// Public wish submission route (no account required, rate limited)
router.post('/:username', wishSubmitLimiter, createWish);

module.exports = router;

