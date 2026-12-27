/**
 * Wish Controller
 * ---------------
 * Handles submitting secret letters (public), viewing vault contents (public demo),
 * and managing received wishes (owner only — strictly verified against req.userId).
 */

const mongoose = require('mongoose');
const User = require('../models/User');
const Wish = require('../models/Wish');

const GIFT_STYLES = Wish.GIFT_STYLES;

// All real vaults unlock on January 1, 2027 at 12:00 AM IST (Asia/Kolkata)
const VAULT_UNLOCK_AT = new Date('2027-01-01T00:00:00+05:30');

function isVaultUnlocked() {
  return Date.now() >= VAULT_UNLOCK_AT.getTime();
}

// Sample demo letters returned ONLY for the clearly labeled /vault/demo preview page
const DEMO_WISHES = [
  {
    id: 'demo-1',
    senderName: 'Rohan',
    isAnonymous: false,
    giftStyle: 'gold',
    memoryText:
      'Remember our late-night chai walks after exams when we swore we would finish the syllabus by midnight and ended up laughing until 3 AM instead? Still my favorite night of 2026.',
    wishText:
      'May 2027 bring you bold opportunities, peaceful mornings, and the exact success you have been quietly working so hard for.',
    createdAt: '2026-12-22T18:30:00.000Z',
  },
  {
    id: 'demo-2',
    senderName: 'Ananya',
    isAnonymous: false,
    giftStyle: 'envelope',
    memoryText:
      'The monsoon road trip when Google Maps took us down a tiny hill road and we watched the rain clear over the valley with bad playlist singing.',
    wishText:
      'Wishing you twelve months of good health, unexpected joy, and plenty of excuses to take more spontaneous trips together.',
    createdAt: '2026-12-23T14:15:00.000Z',
  },
  {
    id: 'demo-3',
    senderName: 'Anonymous',
    isAnonymous: true,
    giftStyle: 'ribbon',
    memoryText:
      'You checked in on me during a really overwhelming week without making it a big deal. One kind message genuinely turned my whole month around.',
    wishText:
      'I hope 2027 returns all the warmth and kindness you quietly give to everyone around you, multiplied ten times over.',
    createdAt: '2026-12-24T09:45:00.000Z',
  },
  {
    id: 'demo-4',
    senderName: 'Karthik',
    isAnonymous: false,
    giftStyle: 'card',
    memoryText:
      'That Sunday afternoon we tried making homemade pizza from scratch and somehow turned the kitchen into a flour storm. Honestly tasted amazing anyway.',
    wishText:
      'Here is to new milestones, bigger dreams, and another year of turning ordinary weekends into unforgettable stories.',
    createdAt: '2026-12-24T20:10:00.000Z',
  },
  {
    id: 'demo-5',
    senderName: 'Meera',
    isAnonymous: false,
    giftStyle: 'gold',
    memoryText:
      'Celebrating your big presentation win over ice cream at 10 PM. Seeing how proud and relieved you looked made my entire week.',
    wishText:
      'Keep shining in 2027. May your curiosity stay loud, your stress stay small, and your circle stay full of people who cheer for you.',
    createdAt: '2026-12-25T11:20:00.000Z',
  },
  {
    id: 'demo-6',
    senderName: 'Best Friend',
    isAnonymous: false,
    giftStyle: 'envelope',
    memoryText:
      'Every single random voice note, inside joke, and "call me in 5" conversation that carried us through the busiest parts of 2026.',
    wishText:
      'Happy New Year 2027! May this year be gentle, exciting, and full of moments we will still talk about ten years from now.',
    createdAt: '2026-12-26T04:00:00.000Z',
  },
];

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

/**
 * GET /api/wishes/vault/:username (also aliased at /api/wishes/tree/:username)
 * Returns paginated secret letters for the demo vault or an owner's vault.
 */
async function getPublicTreeWishes(req, res, next) {
  try {
    const username = String(req.params.username || '').trim().toLowerCase();

    if (username === 'demo') {
      return res.json({
        wishes: DEMO_WISHES,
        pagination: { page: 1, limit: 24, total: DEMO_WISHES.length, hasMore: false },
        isDemo: true,
      });
    }

    if (!/^[a-z0-9_-]{3,30}$/.test(username)) {
      return res.status(404).json({ message: 'Secret Memory Vault not found.' });
    }

    const recipient = await User.findOne({ username }).select('_id').lean();
    if (!recipient) {
      return res.status(404).json({ message: 'Secret Memory Vault not found.' });
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(60, Math.max(1, parseInt(req.query.limit, 10) || 36));
    const skip = (page - 1) * limit;

    const [wishes, total] = await Promise.all([
      Wish.find({ recipientId: recipient._id })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .select('senderName isAnonymous memoryText wishText giftStyle createdAt')
        .lean(),
      Wish.countDocuments({ recipientId: recipient._id }),
    ]);

    return res.json({
      wishes: wishes.map((w) => ({
        id: w._id,
        senderName: w.isAnonymous ? 'Anonymous' : w.senderName,
        isAnonymous: w.isAnonymous,
        memoryText: w.memoryText,
        wishText: w.wishText,
        giftStyle: w.giftStyle,
        createdAt: w.createdAt,
      })),
      pagination: {
        page,
        limit,
        total,
        hasMore: skip + wishes.length < total,
      },
      isDemo: false,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/wishes/:username (public — no account required)
 * Always looks up recipientId from the URL username; never trusts any recipientId in body.
 */
async function createWish(req, res, next) {
  try {
    const username = String(req.params.username || '').trim().toLowerCase();

    // Hidden honeypot spam field: real users leave this empty, bots fill it in
    if (typeof req.body.website === 'string' && req.body.website.trim() !== '') {
      return res.status(201).json({ message: 'Your wish has been wrapped as a gift!' });
    }

    if (username === 'demo') {
      return res.status(400).json({
        message: 'This is a read-only demo vault. Create your own free Secret Memory Vault to receive real wishes!',
      });
    }

    if (!/^[a-z0-9_-]{3,30}$/.test(username)) {
      return res.status(404).json({ message: 'Secret Memory Vault not found.' });
    }

    const recipient = await User.findOne({ username }).select('_id fullName').lean();
    if (!recipient) {
      return res.status(404).json({ message: 'We could not find a Secret Memory Vault for that link.' });
    }

    const memoryText = typeof req.body.memoryText === 'string' ? req.body.memoryText.trim() : '';
    const wishText = typeof req.body.wishText === 'string' ? req.body.wishText.trim() : '';
    const isAnonymous = req.body.isAnonymous === true || req.body.isAnonymous === 'true';
    const rawSenderName = typeof req.body.senderName === 'string' ? req.body.senderName.trim() : '';

    if (memoryText.length < 5) {
      return res.status(400).json({ message: 'Please write a memory from 2026 (at least 5 characters).' });
    }
    if (memoryText.length > 1500) {
      return res.status(400).json({ message: 'Your memory must be 1,500 characters or fewer.' });
    }
    if (wishText.length < 5) {
      return res.status(400).json({ message: 'Please write a New Year wish for 2027 (at least 5 characters).' });
    }
    if (wishText.length > 1500) {
      return res.status(400).json({ message: 'Your New Year wish must be 1,500 characters or fewer.' });
    }
    if (rawSenderName.length > 60) {
      return res.status(400).json({ message: 'Your name must be 60 characters or fewer.' });
    }

    // If anonymous is checked, store "Anonymous" and discard any typed name for privacy
    const senderName = isAnonymous ? 'Anonymous' : rawSenderName || 'A Friend';

    // Pick requested gift style if valid, otherwise rotate nicely
    const requestedStyle = typeof req.body.giftStyle === 'string' ? req.body.giftStyle.trim() : '';
    const giftStyle = GIFT_STYLES.includes(requestedStyle)
      ? requestedStyle
      : GIFT_STYLES[Math.floor(Math.random() * GIFT_STYLES.length)];

    const wish = await Wish.create({
      recipientId: recipient._id,
      senderName,
      memoryText,
      wishText,
      isAnonymous,
      giftStyle,
    });

    return res.status(201).json({
      message: `Your message has been safely sealed inside ${recipient.fullName}'s vault!`,
      wish: {
        id: wish._id,
        senderName: wish.senderName,
        isAnonymous: wish.isAnonymous,
        giftStyle: wish.giftStyle,
        createdAt: wish.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/wishes/received (protected — owner only)
 * Supports ?sort=newest|oldest, ?favorite=true, ?search=text, ?page=1&limit=50
 */
async function getReceivedWishes(req, res, next) {
  try {
    const unlocked = isVaultUnlocked();
    const filter = { recipientId: req.userId };

    if (req.query.favorite === 'true') {
      filter.isFavorite = true;
    }

    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const escaped = req.query.search.trim().slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      // Before Jan 1 midnight, only allow searching senderName so locked letter text cannot be probed
      filter.$or = unlocked
        ? [{ senderName: regex }, { memoryText: regex }, { wishText: regex }]
        : [{ senderName: regex }];
    }

    const sortDirection = req.query.sort === 'oldest' ? 1 : -1;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));
    const skip = (page - 1) * limit;

    const [wishes, total, allCount, favCount] = await Promise.all([
      Wish.find(filter)
        .sort({ createdAt: sortDirection })
        .skip(skip)
        .limit(limit)
        .select('senderName memoryText wishText isAnonymous isFavorite giftStyle createdAt')
        .lean(),
      Wish.countDocuments(filter),
      Wish.countDocuments({ recipientId: req.userId }),
      Wish.countDocuments({ recipientId: req.userId, isFavorite: true }),
    ]);

    return res.json({
      isUnlocked: unlocked,
      unlockAt: VAULT_UNLOCK_AT.toISOString(),
      wishes: wishes.map((w) => ({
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
      counts: {
        total: allCount,
        favorites: favCount,
        filtered: total,
      },
      pagination: {
        page,
        limit,
        total,
        hasMore: skip + wishes.length < total,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/wishes/:id (protected — owner only)
 */
async function getWishById(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid wish ID.' });
    }

    const wish = await Wish.findById(id).lean();
    if (!wish) {
      return res.status(404).json({ message: 'Wish not found.' });
    }

    if (String(wish.recipientId) !== String(req.userId)) {
      return res.status(403).json({ message: 'You do not have permission to view this private wish.' });
    }

    if (!isVaultUnlocked()) {
      return res.status(403).json({
        message: 'Your Secret Memory Vault unlocks on January 1, 2027 at 12:00 AM IST.',
        isLocked: true,
        unlockAt: VAULT_UNLOCK_AT.toISOString(),
      });
    }

    return res.json({
      wish: {
        id: wish._id,
        senderName: wish.isAnonymous ? 'Anonymous' : wish.senderName,
        memoryText: wish.memoryText,
        wishText: wish.wishText,
        isAnonymous: wish.isAnonymous,
        isFavorite: wish.isFavorite,
        giftStyle: wish.giftStyle,
        createdAt: wish.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/wishes/:id/favorite (protected — owner only)
 */
async function toggleFavorite(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid wish ID.' });
    }

    const wish = await Wish.findOne({ _id: id, recipientId: req.userId });
    if (!wish) {
      return res.status(404).json({ message: 'Wish not found or you do not own this message.' });
    }

    if (typeof req.body.isFavorite === 'boolean') {
      wish.isFavorite = req.body.isFavorite;
    } else {
      wish.isFavorite = !wish.isFavorite;
    }

    await wish.save();

    return res.json({
      message: wish.isFavorite ? 'Added to favorites.' : 'Removed from favorites.',
      wish: {
        id: wish._id,
        isFavorite: wish.isFavorite,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/wishes/:id (protected — owner only)
 */
async function deleteWish(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid wish ID.' });
    }

    const deleted = await Wish.findOneAndDelete({
      _id: id,
      recipientId: req.userId,
    });

    if (!deleted) {
      return res.status(404).json({ message: 'Wish not found or you do not own this message.' });
    }

    return res.json({ message: 'Message removed from your Secret Memory Vault.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getPublicTreeWishes,
  createWish,
  getReceivedWishes,
  getWishById,
  toggleFavorite,
  deleteWish,
};

