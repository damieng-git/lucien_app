const router = require('express').Router();
const db = require('../db');

const CREATED_BY_OPTIONS = ['damien', 'lucie'];
const VISIBLE_TO_OPTIONS = ['damien', 'lucie', 'both'];
const LIST_TYPE_OPTIONS = ['general', 'grocery', 'wishlist', 'notes'];

// GET / — Returns {lists: [...]} with item_count for each list
router.get('/', (req, res) => {
  try {
    const lists = db.prepare(`
      SELECT sl.*, COUNT(li.id) AS item_count
      FROM shared_lists sl
      LEFT JOIN list_items li ON li.list_id = sl.id
      GROUP BY sl.id
      ORDER BY sl.pinned DESC, sl.created_at DESC
    `).all();
    res.json({ lists });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST /
router.post('/', (req, res) => {
  try {
    const { title, icon, visible_to, created_by, list_type, pinned } = req.body;

    if (!title || typeof title !== 'string') {
      return res.status(400).json({ error: 'title is required' });
    }
    if (!created_by || !CREATED_BY_OPTIONS.includes(created_by)) {
      return res.status(400).json({ error: `created_by must be one of: ${CREATED_BY_OPTIONS.join(', ')}` });
    }

    const visibleToVal = visible_to || 'both';
    if (!VISIBLE_TO_OPTIONS.includes(visibleToVal)) {
      return res.status(400).json({ error: `visible_to must be one of: ${VISIBLE_TO_OPTIONS.join(', ')}` });
    }

    const listTypeVal = list_type || 'general';
    if (!LIST_TYPE_OPTIONS.includes(listTypeVal)) {
      return res.status(400).json({ error: `list_type must be one of: ${LIST_TYPE_OPTIONS.join(', ')}` });
    }

    const pinnedVal = pinned === true || pinned === 1 ? 1 : 0;

    const stmt = db.prepare(`
      INSERT INTO shared_lists (title, icon, created_by, visible_to, list_type, pinned)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(title.trim(), icon || '📝', created_by, visibleToVal, listTypeVal, pinnedVal);
    const list = db.prepare('SELECT * FROM shared_lists WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ list });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT') return res.status(400).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// Items routes must be before /:id so that /5/items matches
// GET /:id/items
router.get('/:id/items', (req, res) => {
  try {
    const listId = parseInt(req.params.id, 10);
    if (isNaN(listId)) return res.status(400).json({ error: 'Invalid list id' });
    const list = db.prepare('SELECT id FROM shared_lists WHERE id = ?').get(listId);
    if (!list) return res.status(404).json({ error: 'List not found' });

    const items = db.prepare(`
      SELECT * FROM list_items WHERE list_id = ? ORDER BY position ASC, id ASC
    `).all(listId);
    res.json({ items });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST /:id/items
router.post('/:id/items', (req, res) => {
  try {
    const listId = parseInt(req.params.id, 10);
    if (isNaN(listId)) return res.status(400).json({ error: 'Invalid list id' });
    const list = db.prepare('SELECT id FROM shared_lists WHERE id = ?').get(listId);
    if (!list) return res.status(404).json({ error: 'List not found' });

    const { content, added_by } = req.body;

    if (!content || typeof content !== 'string') {
      return res.status(400).json({ error: 'content is required' });
    }
    if (!added_by || !CREATED_BY_OPTIONS.includes(added_by)) {
      return res.status(400).json({ error: `added_by must be one of: ${CREATED_BY_OPTIONS.join(', ')}` });
    }

    const maxPos = db.prepare('SELECT COALESCE(MAX(position), 0) AS mx FROM list_items WHERE list_id = ?').get(listId);
    const position = (maxPos?.mx ?? 0) + 1;

    const stmt = db.prepare(`
      INSERT INTO list_items (list_id, content, added_by, position)
      VALUES (?, ?, ?, ?)
    `);
    const result = stmt.run(listId, content.trim(), added_by, position);
    const item = db.prepare('SELECT * FROM list_items WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ item });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT') return res.status(400).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// PUT /:id/items/:itemId
router.put('/:id/items/:itemId', (req, res) => {
  try {
    const listId = parseInt(req.params.id, 10);
    const itemId = parseInt(req.params.itemId, 10);
    if (isNaN(listId)) return res.status(400).json({ error: 'Invalid list id' });
    if (isNaN(itemId)) return res.status(400).json({ error: 'Invalid item id' });

    const item = db.prepare('SELECT * FROM list_items WHERE id = ? AND list_id = ?').get(itemId, listId);
    if (!item) return res.status(404).json({ error: 'Item not found' });

    const { content, checked, position, bought_by, quantity, aisle } = req.body;
    const updates = [];
    const values = [];

    if (content !== undefined) {
      if (typeof content !== 'string') return res.status(400).json({ error: 'content must be string' });
      updates.push('content = ?');
      values.push(content.trim());
    }
    if (checked !== undefined) {
      updates.push('checked = ?');
      values.push(checked === true || checked === 1 ? 1 : 0);
    }
    if (position !== undefined) {
      const pos = parseInt(position, 10);
      if (isNaN(pos) || pos < 0) return res.status(400).json({ error: 'position must be non-negative integer' });
      updates.push('position = ?');
      values.push(pos);
    }
    if (bought_by !== undefined) {
      const val = bought_by && CREATED_BY_OPTIONS.includes(bought_by) ? bought_by : null;
      updates.push('bought_by = ?');
      values.push(val);
    }
    if (quantity !== undefined) {
      updates.push('quantity = ?');
      values.push(quantity === null || quantity === '' ? null : String(quantity));
    }
    if (aisle !== undefined) {
      updates.push('aisle = ?');
      values.push(aisle === null || aisle === '' ? null : String(aisle).trim());
    }

    if (updates.length === 0) return res.json({ item });
    values.push(itemId);
    db.prepare(`UPDATE list_items SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    const updated = db.prepare('SELECT * FROM list_items WHERE id = ?').get(itemId);
    res.json({ item: updated });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT') return res.status(400).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// DELETE /:id/items/:itemId
router.delete('/:id/items/:itemId', (req, res) => {
  try {
    const listId = parseInt(req.params.id, 10);
    const itemId = parseInt(req.params.itemId, 10);
    if (isNaN(listId)) return res.status(400).json({ error: 'Invalid list id' });
    if (isNaN(itemId)) return res.status(400).json({ error: 'Invalid item id' });

    const result = db.prepare('DELETE FROM list_items WHERE id = ? AND list_id = ?').run(itemId, listId);
    if (result.changes === 0) return res.status(404).json({ error: 'Item not found' });
    res.json({ message: 'Item deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// PUT /:id — Update list metadata
router.put('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
    const existing = db.prepare('SELECT * FROM shared_lists WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'List not found' });

    const { title, icon, visible_to, pinned } = req.body;
    const updates = [];
    const values = [];

    if (title !== undefined) {
      if (!title || typeof title !== 'string') return res.status(400).json({ error: 'title must be non-empty string' });
      updates.push('title = ?');
      values.push(title.trim());
    }
    if (icon !== undefined) { updates.push('icon = ?'); values.push(icon || '📝'); }
    if (visible_to !== undefined) {
      if (!VISIBLE_TO_OPTIONS.includes(visible_to)) return res.status(400).json({ error: `visible_to must be one of: ${VISIBLE_TO_OPTIONS.join(', ')}` });
      updates.push('visible_to = ?');
      values.push(visible_to);
    }
    if (pinned !== undefined) {
      updates.push('pinned = ?');
      values.push(pinned === true || pinned === 1 ? 1 : 0);
    }

    if (updates.length === 0) return res.json({ list: existing });
    values.push(id);
    db.prepare(`UPDATE shared_lists SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    const list = db.prepare('SELECT * FROM shared_lists WHERE id = ?').get(id);
    res.json({ list });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT') return res.status(400).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// DELETE /:id — Hard delete list + cascade items
router.delete('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
    const existing = db.prepare('SELECT * FROM shared_lists WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'List not found' });
    db.prepare('DELETE FROM shared_lists WHERE id = ?').run(id);
    res.json({ message: 'List deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
