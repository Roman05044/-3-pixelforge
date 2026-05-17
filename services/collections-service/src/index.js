const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const morgan = require('morgan');
const collectionRoutes = require('./routes/collections');

const app = express();
const PORT = process.env.PORT || 3003;

app.use(cors());
app.use(morgan('combined'));
app.use(express.json({ limit: '50mb' }));

// ── Health Check ─────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'collections-service',
    timestamp: new Date().toISOString()
  });
});

// ── Routes ───────────────────────────────────────────
app.use('/collections', collectionRoutes);

// ── MongoDB Connection + Start ───────────────────────
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/pixelforge';

mongoose.connect(MONGO_URI)
  .then(() => {
    console.log('✅ MongoDB connected (Collections)');
    app.listen(PORT, () => {
      console.log(`📦 Collections Service running on port ${PORT}`);
    });
  })
  .catch(err => {
    console.error('❌ MongoDB connection error:', err.message);
    process.exit(1);
  });
