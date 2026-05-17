/**
 * Схема та модель Mongoose для колекцій користувача (збережених груп об'єктів Canvas).
 * 
 * Основні процеси у файлі:
 * 1. Опис структури документа колекції (ідентифікатор користувача, назва, опис, теги).
 * 2. Організація збереження серіалізованих об'єктів Fabric.js (у полі `objects` типу Mixed).
 * 3. Конфігурація супутніх метаданих (кількість елементів, мініатюра прев'ю, розміри полотна).
 * 4. Створення оптимізованих пошукових індексів MongoDB за користувачем, назвою та тегами.
 * 5. Експорт моделі Collection для взаємодії з базою даних у контролерах.
 */

const mongoose = require('mongoose');

const collectionSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true,
    index: true
  },
  name: {
    type: String,
    required: true,
    default: 'Untitled Collection'
  },
  description: {
    type: String,
    default: ''
  },
  tags: [{
    type: String
  }],
  objects: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  objectCount: {
    type: Number,
    default: 0
  },
  thumbnailUrl: {
    type: String,
    default: ''
  },
  canvasWidth: Number,
  canvasHeight: Number,
  isGroup: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

collectionSchema.index({ userId: 1, name: 1 });
collectionSchema.index({ tags: 1 });

module.exports = mongoose.model('Collection', collectionSchema);
