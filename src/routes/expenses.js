const router = require('express').Router();
const db = require('../db');

const ALLOWED_CATEGORIES = [
  'Courses',
  'Maison',
  'Chat',
  'Abonnements',
  'Loyer & charges',
  'Santé',
  'Transport',
  'Restaurant',
  'Loisirs',
  'Autre'
];

const USERS = ['damien', 'lucie'];

function parseDateRange(query) {
  const { month, from, to } = query;
  const today = new Date().toISOString().slice(0, 10);

  if (month) {
    const match = month.match(/^(\d{4})-(\d{2})$/);
    if (!match) return { error: 'month doit être au format YYYY-MM' };
    const [, year, m] = match;
    const lastDay = new Date(parseInt(year, 10), parseInt(m, 10), 0).getDate();
    return {
      from: `${year}-${m}-01 00:00:00`,
      to: `${year}-${m}-${String(lastDay).padStart(2, '0')} 23:59:59`
    };
  }

  if (from && to) {
    return {
      from: `${from} 00:00:00`,
      to: `${to} 23:59:59`
    };
  }

  return null;
}

function computeSummary(expenses) {
  let total = 0;
  const paid = { damien: 0, lucie: 0 };
  const effective = { damien: 0, lucie: 0 };
  const other = { damien: 'lucie', lucie: 'damien' };

  for (const e of expenses) {
    const amount = e.amount;
    const ratio = e.split_ratio ?? 0;
    total += amount;
    paid[e.paid_by] = (paid[e.paid_by] || 0) + amount;
    effective[e.paid_by] = (effective[e.paid_by] || 0) + (1 - ratio) * amount;
    effective[other[e.paid_by]] = (effective[other[e.paid_by]] || 0) + ratio * amount;
  }

  const diff = (effective.damien || 0) - (effective.lucie || 0);
  const settlementAmount = Math.abs(diff) / 2;
  const settlement = settlementAmount > 0
    ? {
        from: diff > 0 ? 'lucie' : 'damien',
        to: diff > 0 ? 'damien' : 'lucie',
        amount: Math.round(settlementAmount * 100) / 100
      }
    : null;

  return {
    total: Math.round(total * 100) / 100,
    paid: {
      damien: Math.round((paid.damien || 0) * 100) / 100,
      lucie: Math.round((paid.lucie || 0) * 100) / 100
    },
    effective: {
      damien: Math.round((effective.damien || 0) * 100) / 100,
      lucie: Math.round((effective.lucie || 0) * 100) / 100
    },
    settlement
  };
}

// GET / — Query params: ?month=2026-02 or ?from=DATE&to=DATE
router.get('/', (req, res) => {
  try {
    const range = parseDateRange(req.query);
    if (range && range.error) {
      return res.status(400).json({ error: range.error });
    }

    let expenses;
    if (range) {
      const stmt = db.prepare(
        'SELECT * FROM expenses WHERE date >= ? AND date <= ? ORDER BY date DESC, id DESC'
      );
      expenses = stmt.all(range.from, range.to);
    } else {
      expenses = db.prepare('SELECT * FROM expenses ORDER BY date DESC, id DESC').all();
    }

    const summary = computeSummary(expenses);
    res.json({ expenses, summary });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST / — Create expense
router.post('/', (req, res) => {
  try {
    const { paid_by, amount, category, description, task_id, split_ratio } = req.body;

    if (!paid_by || typeof paid_by !== 'string') {
      return res.status(400).json({ error: 'paid_by est requis' });
    }
    if (!USERS.includes(paid_by)) {
      return res.status(400).json({ error: 'paid_by doit être damien ou lucie' });
    }

    if (amount === undefined || amount === null) {
      return res.status(400).json({ error: 'amount est requis' });
    }
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0 || amt > 99999) {
      return res.status(400).json({ error: 'amount doit être > 0 et <= 99999' });
    }

    if (!category || typeof category !== 'string') {
      return res.status(400).json({ error: 'category est requis' });
    }
    if (!ALLOWED_CATEGORIES.includes(category)) {
      return res.status(400).json({ error: `category doit être parmi: ${ALLOWED_CATEGORIES.join(', ')}` });
    }

    if (description !== undefined && description !== null && description !== '') {
      if (typeof description !== 'string' || description.length > 200) {
        return res.status(400).json({ error: 'description ne doit pas dépasser 200 caractères' });
      }
    }

    if (task_id !== undefined && task_id !== null && task_id !== '') {
      if (typeof task_id !== 'string') {
        return res.status(400).json({ error: 'task_id doit être une chaîne' });
      }
      const taskExists = db.prepare('SELECT id FROM tasks WHERE id = ?').get(task_id);
      if (!taskExists) {
        return res.status(400).json({ error: 'task_id doit exister' });
      }
    }

    let ratio = 0;
    if (split_ratio !== undefined && split_ratio !== null) {
      ratio = parseFloat(split_ratio);
      if (isNaN(ratio) || ratio < 0 || ratio > 1) {
        return res.status(400).json({ error: 'split_ratio doit être entre 0 et 1' });
      }
    }

    const stmt = db.prepare(`
      INSERT INTO expenses (paid_by, amount, category, description, task_id, split_ratio)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      paid_by,
      amt,
      category,
      description || null,
      task_id || null,
      ratio
    );
    const expense = db.prepare('SELECT * FROM expenses WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ expense });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT') {
      return res.status(400).json({ error: err.message });
    }
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// PUT /:id — Update expense
router.put('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ error: 'id invalide' });
    }
    const existing = db.prepare('SELECT * FROM expenses WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Dépense non trouvée' });
    }

    const { paid_by, amount, category, description, task_id, split_ratio } = req.body;
    const updates = [];
    const values = [];

    if (paid_by !== undefined) {
      if (!USERS.includes(paid_by)) {
        return res.status(400).json({ error: 'paid_by doit être damien ou lucie' });
      }
      updates.push('paid_by = ?');
      values.push(paid_by);
    }
    if (amount !== undefined) {
      const amt = parseFloat(amount);
      if (isNaN(amt) || amt <= 0 || amt > 99999) {
        return res.status(400).json({ error: 'amount doit être > 0 et <= 99999' });
      }
      updates.push('amount = ?');
      values.push(amt);
    }
    if (category !== undefined) {
      if (!ALLOWED_CATEGORIES.includes(category)) {
        return res.status(400).json({ error: `category doit être parmi: ${ALLOWED_CATEGORIES.join(', ')}` });
      }
      updates.push('category = ?');
      values.push(category);
    }
    if (description !== undefined) {
      if (description !== null && description !== '' && (typeof description !== 'string' || description.length > 200)) {
        return res.status(400).json({ error: 'description ne doit pas dépasser 200 caractères' });
      }
      updates.push('description = ?');
      values.push(description || null);
    }
    if (task_id !== undefined) {
      if (task_id !== null && task_id !== '') {
        const taskExists = db.prepare('SELECT id FROM tasks WHERE id = ?').get(task_id);
        if (!taskExists) {
          return res.status(400).json({ error: 'task_id doit exister' });
        }
        updates.push('task_id = ?');
        values.push(task_id);
      } else {
        updates.push('task_id = ?');
        values.push(null);
      }
    }
    if (split_ratio !== undefined) {
      const ratio = parseFloat(split_ratio);
      if (isNaN(ratio) || ratio < 0 || ratio > 1) {
        return res.status(400).json({ error: 'split_ratio doit être entre 0 et 1' });
      }
      updates.push('split_ratio = ?');
      values.push(ratio);
    }

    if (updates.length === 0) {
      return res.json({ expense: existing });
    }

    values.push(id);
    db.prepare(`UPDATE expenses SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    const expense = db.prepare('SELECT * FROM expenses WHERE id = ?').get(id);
    res.json({ expense });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT') {
      return res.status(400).json({ error: err.message });
    }
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// DELETE /:id — Hard delete
router.delete('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ error: 'id invalide' });
    }
    const existing = db.prepare('SELECT id FROM expenses WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Dépense non trouvée' });
    }
    db.prepare('DELETE FROM expenses WHERE id = ?').run(id);
    res.json({ message: 'Dépense supprimée' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
