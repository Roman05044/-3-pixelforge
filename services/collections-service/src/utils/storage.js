const Minio = require('minio');
const { v4: uuidv4 } = require('uuid');

const minioClient = new Minio.Client({
  endPoint: process.env.MINIO_ENDPOINT || 'localhost',
  port: parseInt(process.env.MINIO_PORT) || 9000,
  useSSL: false,
  accessKey: process.env.MINIO_ACCESS_KEY || 'pixelforge_admin',
  secretKey: process.env.MINIO_SECRET_KEY || 'pixelforge_secret_2024'
});

const BUCKET = process.env.MINIO_BUCKET || 'pixelforge-assets';

/**
 * Ініціалізує бакет у MinIO (створює якщо не існує).
 */
async function initBucket() {
  try {
    const exists = await minioClient.bucketExists(BUCKET);
    if (!exists) {
      await minioClient.makeBucket(BUCKET);
      console.log(`✅ MinIO bucket "${BUCKET}" created`);
    }
  } catch (err) {
    console.warn('⚠️  MinIO bucket init warning:', err.message);
  }
}

// Ініціалізація при старті
initBucket();

/**
 * Завантажує thumbnail (base64) у MinIO.
 * @param {string} userId
 * @param {string} base64Data — base64 рядок зображення
 * @returns {Promise<string>} — URL об'єкта
 */
async function uploadThumbnail(userId, base64Data) {
  try {
    const buffer = Buffer.from(base64Data.replace(/^data:image\/\w+;base64,/, ''), 'base64');
    const filename = `thumbnails/${userId}/${uuidv4()}.png`;

    await minioClient.putObject(BUCKET, filename, buffer, buffer.length, {
      'Content-Type': 'image/png'
    });

    return filename;
  } catch (err) {
    console.error('Upload thumbnail error:', err.message);
    return '';
  }
}

/**
 * Видаляє thumbnail з MinIO.
 * @param {string} objectName
 */
async function deleteThumbnail(objectName) {
  try {
    await minioClient.removeObject(BUCKET, objectName);
  } catch (err) {
    console.error('Delete thumbnail error:', err.message);
  }
}

/**
 * Отримує URL для thumbnail.
 * @param {string} objectName
 * @returns {Promise<string>}
 */
async function getThumbnailUrl(objectName) {
  try {
    return await minioClient.presignedGetObject(BUCKET, objectName, 3600);
  } catch (err) {
    console.error('Get thumbnail URL error:', err.message);
    return '';
  }
}

module.exports = { uploadThumbnail, deleteThumbnail, getThumbnailUrl, minioClient, BUCKET };
