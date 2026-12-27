/**
 * User Model
 * ----------
 * Stores each registered Yearbook owner.
 * Notice: passwordHash is excluded by default (select: false) so it is
 * accidentally NEVER sent back in API responses.
 */

const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Full name is required.'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters.'],
      maxlength: [60, 'Full name must be 60 characters or fewer.'],
    },
    username: {
      type: String,
      required: [true, 'Username is required.'],
      unique: true,
      lowercase: true,
      trim: true,
      minlength: [3, 'Username must be at least 3 characters.'],
      maxlength: [30, 'Username must be 30 characters or fewer.'],
      match: [
        /^[a-z0-9_-]{3,30}$/,
        'Username can only contain lowercase letters, numbers, hyphens, and underscores.',
      ],
    },
    email: {
      type: String,
      required: [true, 'Email address is required.'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [120, 'Email must be 120 characters or fewer.'],
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
        'Please enter a valid email address.',
      ],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false, // Never returned unless explicitly requested with .select('+passwordHash')
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false }, // Automatically saves createdAt
  }
);

// Explicit unique indexes for fast lookup across 500+ users (already created by unique: true, documented clearly here)
// Note: Mongoose creates indexes for `unique: true` automatically.

// Extra safety: strip passwordHash and __v whenever a user document is converted to JSON
userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.passwordHash;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);

