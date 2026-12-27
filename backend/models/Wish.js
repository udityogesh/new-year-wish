/**
 * Wish Model
 * ----------
 * Stores each digital gift (2026 memory + 2027 New Year wish)
 * left on a user's Memory Tree.
 */

const mongoose = require('mongoose');

const GIFT_STYLES = ['gold', 'envelope', 'ribbon', 'card'];

const wishSchema = new mongoose.Schema(
  {
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true, // Fast lookups for all wishes belonging to a user
    },
    senderName: {
      type: String,
      trim: true,
      maxlength: [60, 'Sender name must be 60 characters or fewer.'],
      default: 'A Friend',
    },
    memoryText: {
      type: String,
      required: [true, 'Please share a memory from 2026.'],
      trim: true,
      minlength: [5, 'Your memory should be at least 5 characters long.'],
      maxlength: [1500, 'Your memory must be 1,500 characters or fewer.'],
    },
    wishText: {
      type: String,
      required: [true, 'Please write a New Year wish for 2027.'],
      trim: true,
      minlength: [5, 'Your New Year wish should be at least 5 characters long.'],
      maxlength: [1500, 'Your New Year wish must be 1,500 characters or fewer.'],
    },
    isAnonymous: {
      type: Boolean,
      default: false,
    },
    isFavorite: {
      type: Boolean,
      default: false,
    },
    giftStyle: {
      type: String,
      enum: GIFT_STYLES,
      default: 'gold',
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

// Compound indexes make sorting & filtering super fast even with thousands of wishes
wishSchema.index({ recipientId: 1, createdAt: -1 });
wishSchema.index({ recipientId: 1, isFavorite: 1, createdAt: -1 });

wishSchema.statics.GIFT_STYLES = GIFT_STYLES;

module.exports = mongoose.model('Wish', wishSchema);

