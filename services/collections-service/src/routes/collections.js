const express = require('express');
const Collection = require('../models/Collection');
const { uploadThumbnail, deleteThumbnail } = require('../utils/storage');

const router = express.Router();

/**
 * GET /collections
 * Отримати всі колекції поточного користувача.
 */
router.get('/', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'];
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { tag, search, page = 1, limit = 20 } = req.query;
    const query = { userId };

    if (tag) query.tags = tag;
    if (search) query.name = { $regex: search, $options: 'i' };

    const total = await Collection.countDocuments(query);
    const collections = await Collection.find(query)
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .select('-objects'); // Не повертати об'єкти у списку

    res.json({
      collections,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (err) {
    console.error('Get collections error:', err.message);
    res.status(500).json({ error: 'Failed to fetch collections' });
  }
});

/**
 * GET /collections/:id
 * Отримати одну колекцію з об'єктами (для завантаження на canvas).
 */
router.get('/:id', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'];
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const collection = await Collection.findOne({
      _id: req.params.id,
      userId
    });

    if (!collection) {
      return res.status(404).json({ error: 'Collection not found' });
    }

    res.json(collection);
  } catch (err) {
    console.error('Get collection error:', err.message);
    res.status(500).json({ error: 'Failed to fetch collection' });
  }
});

/**
 * POST /collections
 * Створити нову колекцію (зберегти групу об'єктів).
 */
router.post('/', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'];
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { name, description, tags, objects, thumbnail, canvasWidth, canvasHeight, isGroup } = req.body;

    if (!objects) {
      return res.status(400).json({ error: 'Objects data is required' });
    }

    // Завантаження thumbnail у MinIO (якщо є)
    let thumbnailUrl = '';
    if (thumbnail) {
      thumbnailUrl = await uploadThumbnail(userId, thumbnail);
    }

    // Підрахунок об'єктів
    let objectCount = 0;
    if (Array.isArray(objects)) {
      objectCount = objects.length;
    } else if (objects.objects) {
      objectCount = objects.objects.length;
    }

    const collection = new Collection({
      userId,
      name: name || 'Untitled Collection',
      description: description || '',
      tags: tags || [],
      objects,
      objectCount,
      thumbnailUrl,
      canvasWidth,
      canvasHeight,
      isGroup: isGroup !== undefined ? isGroup : true
    });

    await collection.save();

    res.status(201).json(collection);
  } catch (err) {
    console.error('Create collection error:', err.message);
    res.status(500).json({ error: 'Failed to create collection' });
  }
});

/**
 * PUT /collections/:id
 * Оновити колекцію.
 */
router.put('/:id', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'];
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { name, description, tags, objects, thumbnail } = req.body;
    const update = {};

    if (name) update.name = name;
    if (description !== undefined) update.description = description;
    if (tags) update.tags = tags;
    if (objects) {
      update.objects = objects;
      update.objectCount = Array.isArray(objects) ? objects.length : (objects.objects?.length || 0);
    }
    if (thumbnail) {
      update.thumbnailUrl = await uploadThumbnail(userId, thumbnail);
    }

    const collection = await Collection.findOneAndUpdate(
      { _id: req.params.id, userId },
      { $set: update },
      { new: true }
    );

    if (!collection) {
      return res.status(404).json({ error: 'Collection not found' });
    }

    res.json(collection);
  } catch (err) {
    console.error('Update collection error:', err.message);
    res.status(500).json({ error: 'Failed to update collection' });
  }
});

/**
 * DELETE /collections/:id
 * Видалити колекцію.
 */
router.delete('/:id', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'];
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const collection = await Collection.findOneAndDelete({
      _id: req.params.id,
      userId
    });

    if (!collection) {
      return res.status(404).json({ error: 'Collection not found' });
    }

    // Видалити thumbnail з MinIO
    if (collection.thumbnailUrl) {
      await deleteThumbnail(collection.thumbnailUrl).catch(() => {});
    }

    res.json({ message: 'Collection deleted successfully' });
  } catch (err) {
    console.error('Delete collection error:', err.message);
    res.status(500).json({ error: 'Failed to delete collection' });
  }
});

module.exports = router;
