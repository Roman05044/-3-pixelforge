const sharp = require('sharp');

/**
 * Конвертує base64 зображення у вказаний формат.
 * @param {string} base64Data — base64 рядок зображення
 * @param {string} format — png|jpeg|webp
 * @param {object} options — додаткові параметри (quality тощо)
 * @returns {Promise<Buffer>}
 */
async function convertFormat(base64Data, format, options = {}) {
  // Видалити prefix data:image/...;base64,
  const rawBase64 = base64Data.replace(/^data:image\/\w+;base64,/, '');
  const inputBuffer = Buffer.from(rawBase64, 'base64');

  let pipeline = sharp(inputBuffer);

  switch (format) {
    case 'png':
      pipeline = pipeline.png({
        compressionLevel: options.compression || 6,
        quality: options.quality || 100
      });
      break;

    case 'jpeg':
      pipeline = pipeline.flatten({ background: { r: 255, g: 255, b: 255 } })
        .jpeg({
          quality: options.quality || 90,
          mozjpeg: true
        });
      break;

    case 'webp':
      pipeline = pipeline.webp({
        quality: options.quality || 85,
        lossless: options.lossless || false
      });
      break;

    default:
      throw new Error(`Unsupported format: ${format}`);
  }

  return pipeline.toBuffer();
}

module.exports = { convertFormat };
