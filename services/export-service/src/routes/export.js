const express = require('express');
const { convertFormat } = require('../utils/converter');

const router = express.Router();

/**
 * POST /export/png
 * Конвертує base64 зображення у PNG.
 */
router.post('/png', async (req, res) => {
  try {
    const { imageData, quality } = req.body;
    if (!imageData) {
      return res.status(400).json({ error: 'imageData (base64) is required' });
    }

    const buffer = await convertFormat(imageData, 'png', { quality });
    res.set('Content-Type', 'image/png');
    res.set('Content-Disposition', 'attachment; filename="pixelforge-export.png"');
    res.send(buffer);
  } catch (err) {
    console.error('PNG export error:', err.message);
    res.status(500).json({ error: 'Failed to export PNG' });
  }
});

/**
 * POST /export/jpeg
 * Конвертує base64 зображення у JPEG.
 */
router.post('/jpeg', async (req, res) => {
  try {
    const { imageData, quality } = req.body;
    if (!imageData) {
      return res.status(400).json({ error: 'imageData (base64) is required' });
    }

    const buffer = await convertFormat(imageData, 'jpeg', { quality: quality || 90 });
    res.set('Content-Type', 'image/jpeg');
    res.set('Content-Disposition', 'attachment; filename="pixelforge-export.jpg"');
    res.send(buffer);
  } catch (err) {
    console.error('JPEG export error:', err.message);
    res.status(500).json({ error: 'Failed to export JPEG' });
  }
});

/**
 * POST /export/webp
 * Конвертує base64 зображення у WebP.
 */
router.post('/webp', async (req, res) => {
  try {
    const { imageData, quality } = req.body;
    if (!imageData) {
      return res.status(400).json({ error: 'imageData (base64) is required' });
    }

    const buffer = await convertFormat(imageData, 'webp', { quality: quality || 85 });
    res.set('Content-Type', 'image/webp');
    res.set('Content-Disposition', 'attachment; filename="pixelforge-export.webp"');
    res.send(buffer);
  } catch (err) {
    console.error('WebP export error:', err.message);
    res.status(500).json({ error: 'Failed to export WebP' });
  }
});

/**
 * POST /export/project
 * Зберігає проєкт у форматі .pixelforge (JSON).
 */
router.post('/project', async (req, res) => {
  try {
    const { projectData } = req.body;
    if (!projectData) {
      return res.status(400).json({ error: 'projectData is required' });
    }

    const project = {
      version: '1.0.0',
      format: 'pixelforge',
      createdAt: new Date().toISOString(),
      ...projectData
    };

    const jsonStr = JSON.stringify(project, null, 2);
    res.set('Content-Type', 'application/json');
    res.set('Content-Disposition', 'attachment; filename="project.pixelforge"');
    res.send(jsonStr);
  } catch (err) {
    console.error('Project export error:', err.message);
    res.status(500).json({ error: 'Failed to export project' });
  }
});

module.exports = router;
