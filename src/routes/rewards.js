const router = require('express').Router();
const db = require('../db');

const USER_IDS = ['damien', 'lucie'];

// GET / — all active rewards
router.get('/', (req, res) => {
  try {
    const includeInactive = req.query.include === 'all';
    const where = includeInactive ? '' : 'WHERE active = 1';
    const rewards = db.prepare(`SELECT * FROM rewards ${where} ORDER BY point_cost ASC`).all();
    res.json({ rewards });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST / — create reward
router.post('/', (req, res) => {
  try {
    const { name, icon, point_cost, created_by } = req.body;
    if (!name || typeof name !== 'string') return res.status(400).json({ error: 'name is required' });
    if (!point_cost || point_cost < 1) return res.status(400).json({ error: 'point_cost must be > 0' });
    if (!created_by || !USER_IDS.includes(created_by)) return res.status(400).json({ error: 'created_by invalide' });

    const result = db.prepare(
      'INSERT INTO rewards (name, icon, point_cost, created_by) VALUES (?, ?, ?, ?)'
    ).run(name.trim(), icon || '🎁', point_cost, created_by);

    const reward = db.prepare('SELECT * FROM rewards WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ reward });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// PUT /:id — update reward
router.put('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
    const existing = db.prepare('SELECT * FROM rewards WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Reward not found' });

    const { name, icon, point_cost, active } = req.body;
    const updates = [];
    const values = [];

    if (name !== undefined) { updates.push('name = ?'); values.push(String(name).trim()); }
    if (icon !== undefined) { updates.push('icon = ?'); values.push(icon || '🎁'); }
    if (point_cost !== undefined) {
      if (point_cost < 1) return res.status(400).json({ error: 'point_cost must be > 0' });
      updates.push('point_cost = ?'); values.push(point_cost);
    }
    if (active !== undefined) { updates.push('active = ?'); values.push(active ? 1 : 0); }

    if (updates.length === 0) return res.json({ reward: existing });
    values.push(id);
    db.prepare(`UPDATE rewards SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    const reward = db.prepare('SELECT * FROM rewards WHERE id = ?').get(id);
    res.json({ reward });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// DELETE /:id — archive reward
router.delete('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
    const existing = db.prepare('SELECT * FROM rewards WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Reward not found' });
    db.prepare('UPDATE rewards SET active = 0 WHERE id = ?').run(id);
    res.json({ message: 'Reward archived' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
