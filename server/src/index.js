import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

import authRoutes from './routes/auth.js';
import pageRoutes from './routes/pages.js';
import imageRoutes from './routes/images.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 5001;

const MONGODB_URI = process.env.MONGODB_URI;
const DB_NAME = process.env.DB_NAME || 'notion_clone';

// Allowed frontend origins
const allowedOrigins = [
  'http://localhost:5173',
  'https://notion-clone-01-client-ggmn.vercel.app',
];

// MongoDB connection
let connectPromise = null;

async function ensureDbConnected() {
  if (mongoose.connection.readyState === 1) return;

  if (!MONGODB_URI) {
    throw new Error('Missing MONGODB_URI environment variable');
  }

  if (!connectPromise) {
    connectPromise = mongoose
      .connect(MONGODB_URI, {
        dbName: DB_NAME,
        serverSelectionTimeoutMS: 10000,
      })
      .catch((err) => {
        connectPromise = null;
        throw err;
      });
  }

  await connectPromise;
}

// Local environment validation
if (!process.env.VERCEL) {
  if (!MONGODB_URI) {
    console.error('Missing MONGODB_URI in server/.env');
    process.exit(1);
  }

  if (!process.env.JWT_SECRET) {
    console.error('Missing JWT_SECRET in server/.env');
    process.exit(1);
  }
}

app.set('trust proxy', 1);

// Security headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'same-origin' },
    contentSecurityPolicy: false,
  })
);

// CORS configuration
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);

app.use(cookieParser());
app.use(express.json({ limit: '5mb' }));

// Ensure DB connection for API requests
app.use('/api', async (_req, res, next) => {
  try {
    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        error: 'Server misconfigured: missing JWT_SECRET',
      });
    }

    await ensureDbConnected();
    next();
  } catch (err) {
    console.error('Database connection error:', err.message);

    res.status(500).json({
      error: 'Database connection failed',
    });
  }
});

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    dbState:
      mongoose.connection.readyState === 1
        ? 'connected'
        : 'disconnected',
    dbName: mongoose.connection.name || DB_NAME,
  });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/pages', pageRoutes);
app.use('/api/images', imageRoutes);

// Serve frontend locally (not on Vercel)
if (!process.env.VERCEL) {
  const clientDist = path.resolve(__dirname, '../../client/dist');

  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));

    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();

      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }
}

// Error handler
app.use((err, _req, res, _next) => {
  console.error('Server error:', err.message);

  if (err.code === 11000) {
    return res.status(409).json({
      error: 'Duplicate record already exists.',
    });
  }

  const status = err.status || 500;

  res.status(status).json({
    error: status >= 500 ? 'Internal server error' : err.message,
  });
});

// Start local server
async function start() {
  try {
    await ensureDbConnected();

    console.log(
      `MongoDB connected (db: ${mongoose.connection.name})`
    );

    app.listen(PORT, () => {
      console.log(`API server running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  }
}

if (!process.env.VERCEL) {
  start();
}

export default app;
