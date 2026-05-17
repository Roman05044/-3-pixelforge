const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const exportRoutes = require('./routes/export');

const app = express();
const PORT = process.env.PORT || 3004;

app.use(cors());
app.use(morgan('combined'));
app.use(express.json({ limit: '50mb' }));

// ── Health Check ─────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'export-service',
    timestamp: new Date().toISOString()
  });
});

// ── Routes ───────────────────────────────────────────
app.use('/export', exportRoutes);

// ── Start ────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`📤 Export Service running on port ${PORT}`);
});
