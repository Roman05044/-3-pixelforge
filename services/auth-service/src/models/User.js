const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  firebaseUid: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  email: {
    type: String,
    required: true,
    unique: true
  },
  displayName: {
    type: String,
    default: ''
  },
  photoURL: {
    type: String,
    default: ''
  },
  provider: {
    type: String,
    default: 'google'
  },
  preferences: {
    theme: { type: String, default: 'dark' },
    language: { type: String, default: 'uk' },
    defaultCanvasWidth: { type: Number, default: 1920 },
    defaultCanvasHeight: { type: Number, default: 1080 }
  },
  collectionsCount: {
    type: Number,
    default: 0
  },
  lastLoginAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('User', userSchema);
