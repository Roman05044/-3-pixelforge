/**
 * Головний API-шлюз (API Gateway) на базі Express.js для маршрутизації та безпеки додатку.
 * 
 * Основні процеси у файлі:
 * 1. Конфігурація базових middleware для безпеки (helmet), крос-доменних запитів (cors) та логування (morgan).
 * 2. Налаштування загального ліміту частоти запитів (Rate Limiting) для захисту від перевантажень.
 * 3. Перевірка працездатності шлюзу (Health Check маршрут `/health`).
 * 4. Проксування публічних маршрутів авторизації (`/api/auth`) до мікросервісу Auth Service.
 * 5. Валідація JWT-токенів через `authMiddleware` та проксування запитів до захищених мікросервісів обробки зображень (`/api/process`), колекцій (`/api/collections`) та експорту (`/api/export`).
 * 6. Маршрутизація X-User-Id заголовків для ідентифікації користувача на рівні мікросервісів.
 * 7. Забезпечення централізованої обробки 404 (Route not found) та 500 (Internal gateway error) помилок.
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { createProxyMiddleware } = require('http-proxy-middleware');
const rateLimit = require('express-rate-limit');
const { authMiddleware } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true
}));
app.use(morgan('combined'));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  message: { error: 'Too many requests, please try again later.' }
});
app.use(limiter);

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'api-gateway',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

const AUTH_URL = process.env.AUTH_SERVICE_URL || 'http://localhost:3001';
const IMAGE_URL = process.env.IMAGE_PROCESSING_URL || 'http://localhost:3002';
const COLLECTIONS_URL = process.env.COLLECTIONS_SERVICE_URL || 'http://localhost:3003';
const EXPORT_URL = process.env.EXPORT_SERVICE_URL || 'http://localhost:3004';

app.use('/api/auth', createProxyMiddleware({
  target: AUTH_URL,
  changeOrigin: true,
  pathRewrite: { '^/api/auth': '/auth' }
}));

app.use('/api/process', authMiddleware, createProxyMiddleware({
  target: IMAGE_URL,
  changeOrigin: true,
  pathRewrite: { '^/api/process': '/process' },
  onProxyReq: (proxyReq, req) => {
    if (req.userId) {
      proxyReq.setHeader('X-User-Id', req.userId);
    }
  }
}));

app.use('/api/collections', authMiddleware, createProxyMiddleware({
  target: COLLECTIONS_URL,
  changeOrigin: true,
  pathRewrite: { '^/api/collections': '/collections' },
  onProxyReq: (proxyReq, req) => {
    if (req.userId) {
      proxyReq.setHeader('X-User-Id', req.userId);
    }
  }
}));

app.use('/api/export', authMiddleware, createProxyMiddleware({
  target: EXPORT_URL,
  changeOrigin: true,
  pathRewrite: { '^/api/export': '/export' },
  onProxyReq: (proxyReq, req) => {
    if (req.userId) {
      proxyReq.setHeader('X-User-Id', req.userId);
    }
  }
}));

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.use((err, req, res, next) => {
  console.error('Gateway error:', err.message);
  res.status(500).json({ error: 'Internal gateway error' });
});

app.listen(PORT, () => {
  console.log(`🚀 API Gateway running on port ${PORT}`);
  console.log(`   Auth Service:       ${AUTH_URL}`);
  console.log(`   Image Processing:   ${IMAGE_URL}`);
  console.log(`   Collections:        ${COLLECTIONS_URL}`);
  console.log(`   Export:             ${EXPORT_URL}`);
});
