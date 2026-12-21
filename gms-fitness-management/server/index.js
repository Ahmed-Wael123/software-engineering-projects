import 'dotenv/config';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

import { createRateLimiter, xssSanitizer } from './middleware/rateLimit.js';
import authRoutes from './routes/auth.js';
import publicRoutes from './routes/public.js';
import memberRoutes from './routes/members.js';
import trainerRoutes from './routes/trainers.js';
import classRoutes from './routes/classes.js';
import attendanceRoutes from './routes/attendance.js';
import paymentRoutes from './routes/payments.js';
import adminRoutes from './routes/admin.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const app = express();
const PORT = Number(process.env.PORT || 3001);

// Security Headers
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false
  })
);

// CORS
const allowedOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
app.use(
  cors({
    origin: process.env.NODE_ENV === 'production' ? allowedOrigin : true,
    credentials: true
  })
);

// Body Parsers & XSS Sanitizer
app.use(express.json({ limit: '4mb' }));
app.use(express.urlencoded({ extended: true, limit: '4mb' }));
app.use(xssSanitizer);

// Rate Limiting
app.use('/api', createRateLimiter({ windowMs: 60_000, max: 200, keyPrefix: 'api' }));
app.use('/api/auth', createRateLimiter({ windowMs: 60_000, max: 35, keyPrefix: 'auth' }));

// Health Check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'OK',
    service: 'GMS Pro Enterprise API',
    timestamp: new Date().toISOString()
  });
});

// Domain API Routes
app.use('/api/auth', authRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/members', memberRoutes);
app.use('/api/trainers', trainerRoutes);
app.use('/api/classes', classRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/admin', adminRoutes);

// Production Static Frontend Serving (when `npm run build` has been run)
const distDir = path.join(rootDir, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// 404 Handler for unknown API routes
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Global Error Handler
app.use((err, _req, res, _next) => {
  console.error('[API Error]', err);
  const status = err.status || 500;
  res.status(status).json({
    error: err.message || 'Internal Server Error'
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 GMS Pro Enterprise Server running on http://localhost:${PORT}`);
});
