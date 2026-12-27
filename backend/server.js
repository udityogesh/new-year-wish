/**
 * Yearbook – Memory Wishes 2027 Server
 * ------------------------------------
 * Entry point for the Node.js + Express backend.
 * Serves BOTH:
 *   1. The REST API under /api/*
 *   2. The plain HTML/CSS/JS frontend from ../frontend/
 */

const path = require('path');
const express = require('express');
const dotenv = require('dotenv');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');

const connectDB = require('./config/db');
const { sanitizeInput, apiLimiter } = require('./middleware/authMiddleware');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const wishRoutes = require('./routes/wishRoutes');

// Load environment variables from backend/.env
dotenv.config({ path: path.join(__dirname, '.env') });

// Validate required secret early with a helpful beginner-friendly error
if (!process.env.JWT_SECRET) {
  console.error(
    'FATAL: JWT_SECRET is missing. Copy backend/.env.example to backend/.env and set a strong JWT_SECRET.'
  );
  process.exit(1);
}

const app = express();
const PORT = parseInt(process.env.PORT, 10) || 5000;
const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');

// Enable trust proxy when deployed behind Render, Railway, Nginx, or Cloudflare
if (process.env.TRUST_PROXY === 'true') {
  app.set('trust proxy', 1);
}

// 1. Security HTTP headers via Helmet (CSP allows Google Fonts cleanly)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);

// 2. Gzip compression for fast mobile loading
app.use(compression());

// 3. CORS configuration (allows FRONTEND_URL plus same-origin requests)
const allowedOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin / curl / Postman requests (no Origin header)
      if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS policy.'));
    },
    credentials: true,
  })
);

// 4. Body parsing (strict 32kb limit prevents oversized spam payloads)
app.use(express.json({ limit: '32kb' }));
app.use(express.urlencoded({ extended: false, limit: '32kb' }));
app.use(cookieParser());

// 5. Block NoSQL injection operators ($gt, $ne, dotted keys)
app.use(sanitizeInput);

// 6. Health check endpoint (useful for uptime monitors & checking DB status)
app.get('/api/health', (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    status: dbReady ? 'ok' : 'degraded',
    database: dbReady ? 'connected' : 'disconnected',
    uptimeSeconds: Math.round(process.uptime()),
  });
});

// 7. REST API routes
app.use('/api', apiLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/wishes', wishRoutes);

// Catch unknown /api routes cleanly
app.use('/api/*', (_req, res) => {
  res.status(404).json({ message: 'API endpoint not found.' });
});

// 8. Static frontend assets (cache CSS/JS briefly so updates appear quickly)
app.use(
  express.static(FRONTEND_DIR, {
    maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0,
    etag: true,
  })
);

// 9. Clean URL page routes (so /vault/yogeshwar and /dashboard work seamlessly)
app.get('/login', (_req, res) => res.sendFile(path.join(FRONTEND_DIR, 'login.html')));
app.get('/register', (_req, res) => res.sendFile(path.join(FRONTEND_DIR, 'register.html')));
app.get('/dashboard', (_req, res) => res.sendFile(path.join(FRONTEND_DIR, 'dashboard.html')));
app.get('/wishes', (_req, res) => res.sendFile(path.join(FRONTEND_DIR, 'wishes.html')));
app.get('/vault/:username', (_req, res) => res.sendFile(path.join(FRONTEND_DIR, 'vault.html')));
// Backward-compatible redirect for legacy /tree/:username links
app.get('/tree/:username', (req, res) => {
  res.redirect(302, `/vault/${encodeURIComponent(req.params.username)}`);
});
app.get('/send/:username', (_req, res) => res.sendFile(path.join(FRONTEND_DIR, 'send.html')));
app.get('/', (_req, res) => res.sendFile(path.join(FRONTEND_DIR, 'index.html')));

// Fallback for unknown non-API pages
app.use((_req, res) => {
  res.status(404).sendFile(path.join(FRONTEND_DIR, 'index.html'));
});

// 10. Centralized error handler (never leaks stack traces in production)
app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid JSON request body.' });
  }
  if (err.name === 'ValidationError') {
    const firstMsg = Object.values(err.errors)[0]?.message || 'Please check your input.';
    return res.status(400).json({ message: firstMsg });
  }
  if (err.message === 'Not allowed by CORS policy.') {
    return res.status(403).json({ message: err.message });
  }

  console.error('Unhandled server error:', err);
  res.status(err.status || 500).json({
    message:
      process.env.NODE_ENV === 'production'
        ? 'Something went wrong on our end. Please try again.'
        : err.message || 'Internal server error.',
  });
});

// Start server only after MongoDB connects
async function startServer() {
  try {
    await connectDB();

    const server = app.listen(PORT, () => {
      console.log(`Secret Memory Vault 2027 running at http://localhost:${PORT}`);
      console.log(`Demo Memory Vault: http://localhost:${PORT}/vault/demo`);
    });

    // Graceful shutdown so active requests finish cleanly
    const shutdown = async (signal) => {
      console.log(`\n${signal} received. Closing server...`);
      server.close(async () => {
        await mongoose.connection.close(false);
        console.log('Server and database closed cleanly.');
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

startServer();

