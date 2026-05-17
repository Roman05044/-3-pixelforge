const sharp = require('sharp');

/**
 * Застосовує геометричну трансформацію.
 * @param {Buffer} imageBuffer
 * @param {string} transformName — resize|crop|rotate|flip|flop
 * @param {object} params
 * @returns {Promise<Buffer>}
 */
async function applyTransform(imageBuffer, transformName, params = {}) {
  let pipeline = sharp(imageBuffer);

  switch (transformName) {
    case 'resize': {
      const { width, height, fit } = params;
      pipeline = pipeline.resize({
        width: width || null,
        height: height || null,
        fit: fit || 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      });
      break;
    }

    case 'crop': {
      const { left, top, width, height } = params;
      pipeline = pipeline.extract({
        left: Math.max(0, left || 0),
        top: Math.max(0, top || 0),
        width: width || 100,
        height: height || 100
      });
      break;
    }

    case 'rotate': {
      const angle = params.angle || 90;
      pipeline = pipeline.rotate(angle, {
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      });
      break;
    }

    case 'flip':
      // Вертикальне відзеркалення
      pipeline = pipeline.flip();
      break;

    case 'flop':
      // Горизонтальне відзеркалення
      pipeline = pipeline.flop();
      break;

    default:
      throw new Error(`Unknown transform: ${transformName}`);
  }

  return pipeline.png().toBuffer();
}

module.exports = { applyTransform };
