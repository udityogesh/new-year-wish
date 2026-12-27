/**
 * User Controller
 * ---------------
 * Private endpoints return the logged-in user's profile and dashboard stats.
 * Public endpoint returns ONLY non-sensitive info needed to render /vault/:username.
 */

const mongoose = require('mongoose');
const User = require('../models/User');
const Wish = require('../models/Wish');

// All real vaults unlock on January 1, 2027 at 12:00 AM IST (Asia/Kolkata)
const VAULT_UNLOCK_AT = new Date('2027-01-01T00:00:00+05:30');

function isVaultUnlocked() {
  return Date.now() >= VAULT_UNLOCK_AT.getTime();
}

// Built-in Demo Vault profile so "Explore Demo Vault" always works smoothly
const DEMO_PROFILE = {
  fullName: 'Aarav & Friends',
  username: 'demo',
  isDemo: true,
  createdAt: '2026-12-01T00:00:00.000Z',
};

/**
 * GET /api/users/me (protected)
 */
async function getMyProfile(req, res, next) {
  try {
    const user = await User.findById(req.userId)
      .select('fullName username email createdAt')
      .lean();

    if (!user) {
      return res.status(404).json({ message: 'User account not found.' });
    }

    return res.json({
      user: {
        id: user._id,
        fullName: user.fullName,
        username: user.username,
        email: user.email,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/users/me/stats (protected)
 * Uses a fast MongoDB aggregation pipeline to compute dashboard counts in one query.
 */
async function getMyStats(req, res, next) {
  try {
    const recipientId = new mongoose.Types.ObjectId(req.userId);

    const [statsResult, recentWishes] = await Promise.all([
      Wish.aggregate([
        { $match: { recipientId } },
        {
          $group: {
            _id: null,
            totalWishes: { $sum: 1 },
            favoriteCount: {
              $sum: { $cond: ['$isFavorite', 1, 0] },
            },
            uniqueNamedSenders: {
              $addToSet: {
                $cond: [
                  '$isAnonymous',
                  '$$REMOVE',
                  { $toLower: '$senderName' },
                ],
              },
            },
            anonymousCount: {
              $sum: { $cond: ['$isAnonymous', 1, 0] },
            },
          },
        },
        {
          $project: {
            _id: 0,
            totalWishes: 1,
            favoriteCount: 1,
            totalFriends: {
              $add: [{ $size: '$uniqueNamedSenders' }, '$anonymousCount'],
            },
          },
        },
      ]),
      Wish.find({ recipientId })
        .sort({ createdAt: -1 })
        .limit(4)
        .select('senderName memoryText wishText isAnonymous isFavorite giftStyle createdAt')
        .lean(),
    ]);

    const stats = statsResult[0] || {
      totalWishes: 0,
      favoriteCount: 0,
      totalFriends: 0,
    };

    const unlocked = isVaultUnlocked();

    return res.json({
      isUnlocked: unlocked,
      unlockAt: VAULT_UNLOCK_AT.toISOString(),
      stats,
      recentWishes: recentWishes.map((w) => ({
        id: w._id,
        senderName: w.isAnonymous ? 'Anonymous' : w.senderName,
        memoryText: unlocked ? w.memoryText : '',
        wishText: unlocked ? w.wishText : '',
        isLocked: !unlocked,
        isAnonymous: w.isAnonymous,
        isFavorite: w.isFavorite,
        giftStyle: w.giftStyle,
        createdAt: w.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/users/:username (public)
 * IMPORTANT: Never returns email, passwordHash, or private dashboard metrics.
 */
async function getPublicProfile(req, res, next) {
  try {
    const username = String(req.params.username || '').trim().toLowerCase();

    if (username === 'demo') {
      return res.json({
        profile: {
          ...DEMO_PROFILE,
          wishCount: 6,
        },
      });
    }

    if (!/^[a-z0-9_-]{3,30}$/.test(username)) {
      return res.status(404).json({ message: 'Secret Memory Vault not found.' });
    }

    const user = await User.findOne({ username })
      .select('fullName username createdAt')
      .lean();

    if (!user) {
      return res.status(404).json({ message: 'We could not find a Secret Memory Vault with that username.' });
    }

    const wishCount = await Wish.countDocuments({ recipientId: user._id });

    return res.json({
      profile: {
        fullName: user.fullName,
        username: user.username,
        wishCount,
        isDemo: false,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getMyProfile,
  getMyStats,
  getPublicProfile,
};

