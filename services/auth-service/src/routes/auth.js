const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { verifyFirebaseToken } = require('../middleware/firebaseAuth');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'pixelforge_jwt_secret';

/**
 * POST /auth/login
 * Приймає Firebase ID token, верифікує, створює/оновлює користувача,
 * повертає JWT для подальших запитів.
 */
router.post('/login', async (req, res) => {
  try {
    const { firebaseToken } = req.body;

    if (!firebaseToken) {
      return res.status(400).json({ error: 'Firebase token is required' });
    }

    // Верифікація Firebase токена
    const decodedToken = await verifyFirebaseToken(firebaseToken);

    if (!decodedToken) {
      return res.status(401).json({ error: 'Invalid Firebase token' });
    }

    // Знайти або створити користувача
    let user = await User.findOne({ firebaseUid: decodedToken.uid });

    if (!user) {
      user = new User({
        firebaseUid: decodedToken.uid,
        email: decodedToken.email || '',
        displayName: decodedToken.name || decodedToken.email?.split('@')[0] || 'User',
        photoURL: decodedToken.picture || '',
        provider: 'google'
      });
      await user.save();
      console.log(`👤 New user created: ${user.email}`);
    } else {
      user.lastLoginAt = new Date();
      user.displayName = decodedToken.name || user.displayName;
      user.photoURL = decodedToken.picture || user.photoURL;
      await user.save();
    }

    // Генерація JWT
    const token = jwt.sign(
      {
        uid: user.firebaseUid,
        id: user._id,
        email: user.email,
        displayName: user.displayName
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: {
        id: user._id,
        email: user.email,
        displayName: user.displayName,
        photoURL: user.photoURL,
        preferences: user.preferences,
        collectionsCount: user.collectionsCount
      }
    });
  } catch (err) {
    console.error('Login error:', err.message);
    res.status(500).json({ error: 'Authentication failed' });
  }
});

/**
 * GET /auth/profile
 * Повертає профіль поточного користувача.
 */
router.get('/profile', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'];
    if (!userId) {
      return res.status(401).json({ error: 'User ID required' });
    }

    const user = await User.findOne({ firebaseUid: userId });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      id: user._id,
      email: user.email,
      displayName: user.displayName,
      photoURL: user.photoURL,
      preferences: user.preferences,
      collectionsCount: user.collectionsCount,
      createdAt: user.createdAt
    });
  } catch (err) {
    console.error('Profile error:', err.message);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

/**
 * PUT /auth/profile
 * Оновлює налаштування користувача.
 */
router.put('/profile', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'];
    if (!userId) {
      return res.status(401).json({ error: 'User ID required' });
    }

    const { displayName, preferences } = req.body;
    const update = {};
    if (displayName) update.displayName = displayName;
    if (preferences) update.preferences = preferences;

    const user = await User.findOneAndUpdate(
      { firebaseUid: userId },
      { $set: update },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      id: user._id,
      email: user.email,
      displayName: user.displayName,
      photoURL: user.photoURL,
      preferences: user.preferences
    });
  } catch (err) {
    console.error('Update profile error:', err.message);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

module.exports = router;
