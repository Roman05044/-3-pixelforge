const express = require('express');
const multer = require('multer');
const { applyFilter } = require('../processors/filters');
const { applyAdjustment } = require('../processors/adjustments');
const { applyTransform } = require('../processors/transform');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

/**
 * POST /process/filter
 * Застосовує фільтр до зображення.
 * Body: multipart/form-data — file + filter (blur|sharpen|grayscale|sepia|invert|noise) + params
 */
router.post('/filter', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Image file is required' });
    }

    const { filter, params } = req.body;
    const parsedParams = params ? JSON.parse(params) : {};

    const result = await applyFilter(req.file.buffer, filter, parsedParams);

    res.set('Content-Type', 'image/png');
    res.send(result);
  } catch (err) {
    console.error('Filter error:', err.message);
    res.status(500).json({ error: 'Failed to apply filter: ' + err.message });
  }
});

/**
 * POST /process/adjust
 * Коригує яскравість, контраст, відтінок, насиченість.
 * Body: multipart/form-data — file + adjustment + value
 */
router.post('/adjust', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Image file is required' });
    }

    const { adjustment, params } = req.body;
    const parsedParams = params ? JSON.parse(params) : {};

    const result = await applyAdjustment(req.file.buffer, adjustment, parsedParams);

    res.set('Content-Type', 'image/png');
    res.send(result);
  } catch (err) {
    console.error('Adjustment error:', err.message);
    res.status(500).json({ error: 'Failed to apply adjustment: ' + err.message });
  }
});

/**
 * POST /process/transform
 * Трансформує зображення: resize, crop, rotate, flip.
 * Body: multipart/form-data — file + transform + params
 */
router.post('/transform', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Image file is required' });
    }

    const { transform, params } = req.body;
    const parsedParams = params ? JSON.parse(params) : {};

    const result = await applyTransform(req.file.buffer, transform, parsedParams);

    res.set('Content-Type', 'image/png');
    res.send(result);
  } catch (err) {
    console.error('Transform error:', err.message);
    res.status(500).json({ error: 'Failed to apply transform: ' + err.message });
  }
});

module.exports = router;
