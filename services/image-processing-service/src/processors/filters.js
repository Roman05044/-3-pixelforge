const sharp = require('sharp');

/**
 * Застосовує фільтр до зображення за допомогою Sharp.
 * @param {Buffer} imageBuffer — буфер зображення
 * @param {string} filterName — назва фільтру
 * @param {object} params — параметри фільтру
 * @returns {Promise<Buffer>} — оброблене зображення
 */
async function applyFilter(imageBuffer, filterName, params = {}) {
  let pipeline = sharp(imageBuffer);

  switch (filterName) {
    case 'blur':
      pipeline = pipeline.blur(params.sigma || 3);
      break;

    case 'sharpen':
      pipeline = pipeline.sharpen({
        sigma: params.sigma || 1,
        m1: params.flat || 1.0,
        m2: params.jagged || 2.0
      });
      break;

    case 'grayscale':
      pipeline = pipeline.grayscale();
      break;

    case 'sepia': {
      // Sepia через рекомбінацію каналів
      pipeline = pipeline.recomb([
        [0.393, 0.769, 0.189],
        [0.349, 0.686, 0.168],
        [0.272, 0.534, 0.131]
      ]);
      break;
    }

    case 'invert':
      pipeline = pipeline.negate({ alpha: false });
      break;

    case 'noise': {
      // Додає шум через злиття з випадковим буфером
      const meta = await sharp(imageBuffer).metadata();
      const noiseAmount = params.amount || 30;
      const noiseBuffer = Buffer.alloc(meta.width * meta.height * meta.channels);
      for (let i = 0; i < noiseBuffer.length; i++) {
        noiseBuffer[i] = Math.floor(Math.random() * noiseAmount);
      }
      const noiseImage = await sharp(noiseBuffer, {
        raw: { width: meta.width, height: meta.height, channels: meta.channels }
      }).png().toBuffer();

      pipeline = pipeline.composite([{
        input: noiseImage,
        blend: 'add'
      }]);
      break;
    }

    case 'emboss':
      pipeline = pipeline.convolve({
        width: 3, height: 3,
        kernel: [-2, -1, 0, -1, 1, 1, 0, 1, 2]
      });
      break;

    case 'edge-detect':
      pipeline = pipeline.convolve({
        width: 3, height: 3,
        kernel: [-1, -1, -1, -1, 8, -1, -1, -1, -1]
      });
      break;

    default:
      throw new Error(`Unknown filter: ${filterName}`);
  }

  return pipeline.png().toBuffer();
}

module.exports = { applyFilter };
