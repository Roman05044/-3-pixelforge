const sharp = require('sharp');

/**
 * Застосовує корекцію до зображення.
 * @param {Buffer} imageBuffer
 * @param {string} adjustmentName — brightness|contrast|saturation|hue
 * @param {object} params — параметри корекції
 * @returns {Promise<Buffer>}
 */
async function applyAdjustment(imageBuffer, adjustmentName, params = {}) {
  let pipeline = sharp(imageBuffer);

  switch (adjustmentName) {
    case 'brightness': {
      // brightness: -1.0 .. +1.0 (0 = no change)
      const factor = 1 + (params.value || 0);
      pipeline = pipeline.modulate({ brightness: Math.max(0.01, factor) });
      break;
    }

    case 'contrast': {
      // contrast: -100 .. +100
      const contrast = params.value || 0;
      // Sharp's linear: output = a * input + b
      // a > 1 increases contrast, a < 1 decreases
      const a = 1 + contrast / 100;
      const b = -(contrast / 200) * 128;
      pipeline = pipeline.linear(a, b);
      break;
    }

    case 'saturation': {
      // saturation: 0 .. 3 (1 = normal)
      const saturation = params.value || 1;
      pipeline = pipeline.modulate({ saturation: Math.max(0, saturation) });
      break;
    }

    case 'hue': {
      // hue rotation: 0 .. 360 degrees
      const hue = params.value || 0;
      pipeline = pipeline.modulate({ hue });
      break;
    }

    case 'gamma': {
      const gamma = params.value || 2.2;
      pipeline = pipeline.gamma(gamma);
      break;
    }

    case 'levels': {
      // Простий рівень: normalize
      pipeline = pipeline.normalize();
      break;
    }

    default:
      throw new Error(`Unknown adjustment: ${adjustmentName}`);
  }

  return pipeline.png().toBuffer();
}

module.exports = { applyAdjustment };
