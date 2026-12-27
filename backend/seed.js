/**
 * Optional Database Seed Script
 * -----------------------------
 * Creates a sample user (`yogeshwar`) and 6 heartfelt wishes so you can
 * test the full Dashboard, Secret Memory Vault, and Received Wishes pages right away.
 *
 * Run with: npm run seed
 * Safe to run multiple times (skips creation if `yogeshwar` already exists).
 */

const path = require('path');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '.env') });

const connectDB = require('./config/db');
const User = require('./models/User');
const Wish = require('./models/Wish');

async function seed() {
  await connectDB();

  const existing = await User.findOne({ username: 'yogeshwar' });
  if (existing) {
    console.log('User "yogeshwar" already exists. Skipping seed so no data is overwritten.');
    await mongoose.connection.close();
    return;
  }

  const passwordHash = await bcrypt.hash('Yearbook2027!', 10);
  const user = await User.create({
    fullName: 'Yogeshwar',
    username: 'yogeshwar',
    email: 'yogeshwar@example.com',
    passwordHash,
  });

  await Wish.insertMany([
    {
      recipientId: user._id,
      senderName: 'Best Friend',
      isAnonymous: false,
      isFavorite: true,
      giftStyle: 'gold',
      memoryText:
        'Remember our college days, our random jokes and those endless laughs? Those moments made my year special.',
      wishText:
        "May this year bring you happiness, success and everything you dream of. Let's create more beautiful memories together!",
    },
    {
      recipientId: user._id,
      senderName: 'Ananya',
      isAnonymous: false,
      isFavorite: true,
      giftStyle: 'envelope',
      memoryText:
        'That rainy evening when we sat near the window with hot coffee and planned all our big goals for the next year.',
      wishText:
        'Wishing you good health, calm minds on busy days, and plenty of tiny victories worth celebrating in 2027.',
    },
    {
      recipientId: user._id,
      senderName: 'Anonymous',
      isAnonymous: true,
      isFavorite: false,
      giftStyle: 'ribbon',
      memoryText:
        'You always made time to listen when everyone else was rushing. That kind of friendship is rare.',
      wishText:
        'May 2027 surprise you with doors opening in ways you never even imagined.',
    },
    {
      recipientId: user._id,
      senderName: 'Rohan',
      isAnonymous: false,
      isFavorite: false,
      giftStyle: 'card',
      memoryText:
        'Our midnight food run after finishing the toughest project of the semester — never laughed harder in my life.',
      wishText:
        'More adventures, fewer deadlines, and an unforgettable year ahead. Happy New Year 2027!',
    },
    {
      recipientId: user._id,
      senderName: 'Priya',
      isAnonymous: false,
      isFavorite: false,
      giftStyle: 'gold',
      memoryText:
        'Thank you for cheering me on before my interview. Your confidence in me honestly kept me going.',
      wishText:
        'May every dream you wrote down for 2027 turn into a proud reality.',
    },
    {
      recipientId: user._id,
      senderName: 'Karthik',
      isAnonymous: false,
      isFavorite: true,
      giftStyle: 'ribbon',
      memoryText:
        'Every single group call that started as a 5-minute update and somehow lasted two full hours.',
      wishText:
        'Here is to staying close, growing stronger, and making 2027 our best chapter yet!',
    },
  ]);

  console.log('Seed complete!');
  console.log('  Demo account email:    yogeshwar@example.com');
  console.log('  Demo account password: Yearbook2027!');
  console.log('  Secret Vault URL:      /vault/yogeshwar');

  await mongoose.connection.close();
}

seed().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});

