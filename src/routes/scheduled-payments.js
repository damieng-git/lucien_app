const router = require('express').Router();
const db = require('../db');

const PAID_BY_OPTIONS = ['damien', 'lucie'];

// GET / — Active only by default, ?include=inactive for all
router.get('/', (req, res) => {
  try {
    const includeInactive = req.query.include === 'inactive';
    const sql = includeInactive
      ? 'SELECT * FROM scheduled_payments ORDER BY day_of_month ASC, name ASC'
      : 'SELECT * FROM scheduled_payments WHERE active = 1 ORDER BY day_of_month ASC, name ASC';
    const scheduled_payments = db.prepare(sql).all();
    res.json({ scheduled_payments });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST /
router.post('/', (req, res) => {
  try {
    const { name, amount, day_of_month, paid_by, split_ratio, category, auto_debit } = req.body;

    if (!name || typeof name !== 'string') {
      return res.status(400).json({ error: 'name is required' });
    }
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) {
      return res.status(400).json({ error: 'amount must be greater than 0' });
    }
    const dom = parseInt(day_of_month, 10);
    if (isNaN(dom) || dom < 1 || dom > 31) {
      return res.status(400).json({ error: 'day_of_month must be between 1 and 31' });
    }
    if (!paid_by || !PAID_BY_OPTIONS.includes(paid_by)) {
      return res.status(400).json({ error: `paid_by must be one of: ${PAID_BY_OPTIONS.join(', ')}` });
    }
    if (!category || typeof category !== 'string') {
      return res.status(400).json({ error: 'category is required' });
    }

    const split = split_ratio !== undefined ? parseFloat(split_ratio) : 0.5;
    const splitVal = (isNaN(split) || split < 0 || split > 1) ? 0.5 : split;
    const autoDebit = auto_debit === true || auto_debit === 1 ? 1 : 0;

    const stmt = db.prepare(`
      INSERT INTO scheduled_payments (name, amount, day_of_month, paid_by, split_ratio, category, auto_debit)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(name.trim(), amt, dom, paid_by, splitVal, category.trim(), autoDebit);
    const scheduled_payment = db.prepare('SELECT * FROM scheduled_payments WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ scheduled_payment });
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
    const existing = db.prepare('SELECT * FROM scheduled_payments WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Scheduled payment not found' });

    const { name, amount, day_of_month, paid_by, split_ratio, category, auto_debit, active } = req.body;
    const updates = [];
    const values = [];

    if (name !== undefined) {
      if (!name || typeof name !== 'string') return res.status(400).json({ error: 'name must be non-empty string' });
      updates.push('name = ?');
      values.push(name.trim());
    }
    if (amount !== undefined) {
      const amt = parseFloat(amount);
      if (isNaN(amt) || amt <= 0) return res.status(400).json({ error: 'amount must be greater than 0' });
      updates.push('amount = ?');
      values.push(amt);
    }
    if (day_of_month !== undefined) {
      const dom = parseInt(day_of_month, 10);
      if (isNaN(dom) || dom < 1 || dom > 31) return res.status(400).json({ error: 'day_of_month must be between 1 and 31' });
      updates.push('day_of_month = ?');
      values.push(dom);
    }
    if (paid_by !== undefined) {
      if (!PAID_BY_OPTIONS.includes(paid_by)) return res.status(400).json({ error: `paid_by must be one of: ${PAID_BY_OPTIONS.join(', ')}` });
      updates.push('paid_by = ?');
      values.push(paid_by);
    }
    if (split_ratio !== undefined) {
      const s = parseFloat(split_ratio);
      if (isNaN(s) || s < 0 || s > 1) return res.status(400).json({ error: 'split_ratio must be between 0 and 1' });
      updates.push('split_ratio = ?');
      values.push(s);
    }
    if (category !== undefined) {
      if (!category || typeof category !== 'string') return res.status(400).json({ error: 'category must be non-empty string' });
      updates.push('category = ?');
      values.push(category.trim());
    }
    if (auto_debit !== undefined) {
      updates.push('auto_debit = ?');
      values.push(auto_debit === true || auto_debit === 1 ? 1 : 0);
    }
    if (active !== undefined) {
      updates.push('active = ?');
      values.push(active === true || active === 1 ? 1 : 0);
    }

    if (updates.length === 0) return res.json({ scheduled_payment: existing });
    values.push(id);
    db.prepare(`UPDATE scheduled_payments SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    const scheduled_payment = db.prepare('SELECT * FROM scheduled_payments WHERE id = ?').get(id);
    res.json({ scheduled_payment });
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
    const existing = db.prepare('SELECT * FROM scheduled_payments WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Scheduled payment not found' });
    db.prepare('UPDATE scheduled_payments SET active = 0 WHERE id = ?').run(id);
    const scheduled_payment = db.prepare('SELECT * FROM scheduled_payments WHERE id = ?').get(id);
    res.json({ scheduled_payment });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
