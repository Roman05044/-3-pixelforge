const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const processRoutes = require('./routes/process');

const app = express();
const PORT = process.env.PORT || 3002;

app.use(cors());
app.use(morgan('combined'));
app.use(express.json({ limit: '50mb' }));

// ── Health Check ─────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'image-processing',
    timestamp: new Date().toISOString()
  });
});

// ── Routes ───────────────────────────────────────────
app.use('/process', processRoutes);

// ── Start ────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`🖼️  Image Processing Service running on port ${PORT}`);
});
