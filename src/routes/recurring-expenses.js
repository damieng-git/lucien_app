const router = require('express').Router();
const db = require('../db');

const PAID_BY_OPTIONS = ['damien', 'lucie'];

// GET / — Active only by default
router.get('/', (req, res) => {
  try {
    const includeInactive = req.query.include === 'inactive';
    const sql = includeInactive
      ? 'SELECT * FROM recurring_expenses ORDER BY category ASC, amount DESC'
      : 'SELECT * FROM recurring_expenses WHERE active = 1 ORDER BY category ASC, amount DESC';
    const recurring_expenses = db.prepare(sql).all();
    res.json({ recurring_expenses });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST /
router.post('/', (req, res) => {
  try {
    const { paid_by, amount, category, description, split_ratio, day_of_month } = req.body;

    if (!paid_by || !PAID_BY_OPTIONS.includes(paid_by)) {
      return res.status(400).json({ error: `paid_by must be one of: ${PAID_BY_OPTIONS.join(', ')}` });
    }
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) {
      return res.status(400).json({ error: 'amount must be greater than 0' });
    }
    if (!category || typeof category !== 'string') {
      return res.status(400).json({ error: 'category is required' });
    }

    const split = split_ratio !== undefined ? parseFloat(split_ratio) : 0.5;
    const splitVal = (isNaN(split) || split < 0 || split > 1) ? 0.5 : split;
    const dom = day_of_month !== undefined ? parseInt(day_of_month, 10) : 1;
    const domVal = (isNaN(dom) || dom < 1 || dom > 31) ? 1 : dom;

    const stmt = db.prepare(`
      INSERT INTO recurring_expenses (paid_by, amount, category, description, split_ratio, day_of_month)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(paid_by, amt, category.trim(), description || null, splitVal, domVal);
    const recurring_expense = db.prepare('SELECT * FROM recurring_expenses WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ recurring_expense });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT') return res.status(400).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// PUT /:id
router.put('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
    const existing = db.prepare('SELECT * FROM recurring_expenses WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Recurring expense not found' });

    const { paid_by, amount, category, description, split_ratio, day_of_month, active } = req.body;
    const updates = [];
    const values = [];

    if (paid_by !== undefined) {
      if (!PAID_BY_OPTIONS.includes(paid_by)) return res.status(400).json({ error: `paid_by must be one of: ${PAID_BY_OPTIONS.join(', ')}` });
      updates.push('paid_by = ?');
      values.push(paid_by);
    }
    if (amount !== undefined) {
      const amt = parseFloat(amount);
      if (isNaN(amt) || amt <= 0) return res.status(400).json({ error: 'amount must be greater than 0' });
      updates.push('amount = ?');
      values.push(amt);
    }
    if (category !== undefined) {
      if (!category || typeof category !== 'string') return res.status(400).json({ error: 'category must be non-empty string' });
      updates.push('category = ?');
      values.push(category.trim());
    }
    if (description !== undefined) { updates.push('description = ?'); values.push(description || null); }
    if (split_ratio !== undefined) {
      const s = parseFloat(split_ratio);
      if (isNaN(s) || s < 0 || s > 1) return res.status(400).json({ error: 'split_ratio must be between 0 and 1' });
      updates.push('split_ratio = ?');
      values.push(s);
    }
    if (day_of_month !== undefined) {
      const dom = parseInt(day_of_month, 10);
      if (isNaN(dom) || dom < 1 || dom > 31) return res.status(400).json({ error: 'day_of_month must be between 1 and 31' });
      updates.push('day_of_month = ?');
      values.push(dom);
    }
    if (active !== undefined) {
      updates.push('active = ?');
      values.push(active === true || active === 1 ? 1 : 0);
    }

    if (updates.length === 0) return res.json({ recurring_expense: existing });
    values.push(id);
    db.prepare(`UPDATE recurring_expenses SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    const recurring_expense = db.prepare('SELECT * FROM recurring_expenses WHERE id = ?').get(id);
    res.json({ recurring_expense });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT') return res.status(400).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// DELETE /:id — Set active=0
router.delete('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
    const existing = db.prepare('SELECT * FROM recurring_expenses WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Recurring expense not found' });
    db.prepare('UPDATE recurring_expenses SET active = 0 WHERE id = ?').run(id);
    const recurring_expense = db.prepare('SELECT * FROM recurring_expenses WHERE id = ?').get(id);
    res.json({ recurring_expense });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
