const admin = require('firebase-admin');

// Ініціалізація Firebase Admin SDK
// У production використовуйте service account key file
// Для розробки — використовуємо projectId
if (!admin.apps.length) {
  admin.initializeApp({
    projectId: process.env.FIREBASE_PROJECT_ID || 'pixelforge-app'
  });
}

/**
 * Верифікує Firebase ID Token.
 * У development режимі, якщо Firebase не налаштовано,
 * дозволяє mock-токени для тестування.
 */
async function verifyFirebaseToken(idToken) {
  try {
    const decodedToken = await admin.auth().verifyIdToken(idToken);
    return decodedToken;
  } catch (error) {
    console.warn('Firebase token verification failed:', error.message);

    // Development fallback — парсимо JWT без верифікації підпису
    // ТІЛЬКИ для локальної розробки!
    if (process.env.NODE_ENV !== 'production') {
      try {
        const parts = idToken.split('.');
        if (parts.length === 3) {
          const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
          console.warn('⚠️  Using development token fallback');
          return {
            uid: payload.sub || payload.user_id || 'dev-user',
            email: payload.email || 'dev@pixelforge.local',
            name: payload.name || 'Dev User',
            picture: payload.picture || ''
          };
        }
      } catch (parseError) {
        // ignore
      }
    }

    return null;
  }
}

module.exports = { verifyFirebaseToken };
