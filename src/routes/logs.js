const router = require('express').Router();
const db = require('../db');

const DONE_BY_OPTIONS = ['damien', 'lucie'];

function parseDate(str) {
  if (!str || typeof str !== 'string') return null;
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})(\s+\d{2}:\d{2}:\d{2})?$/);
  if (!match) return null;
  return str;
}

// GET / — List logs (?days=30 | ?from=DATE&to=DATE | ?task_id=ID)
router.get('/', (req, res) => {
  try {
    const { days, from, to, task_id } = req.query;
    let sql = `
      SELECT l.id, l.task_id, l.done_by, l.minutes, l.amount, l.note, l.completed_at,
             t.name AS task_name
      FROM logs l
      LEFT JOIN tasks t ON t.id = l.task_id
      WHERE 1=1
    `;
    const params = [];

    if (days !== undefined) {
      const d = parseInt(days, 10);
      if (isNaN(d) || d < 1) {
        return res.status(400).json({ error: 'days doit être un entier positif' });
      }
      sql += ` AND date(l.completed_at) >= date('now', ?)`;
      params.push(`-${d} days`);
    } else if (from || to) {
      const fromVal = parseDate(from);
      const toVal = parseDate(to);
      if (from && !fromVal) {
        return res.status(400).json({ error: 'from doit être une date valide (YYYY-MM-DD)' });
      }
      if (to && !toVal) {
        return res.status(400).json({ error: 'to doit être une date valide (YYYY-MM-DD)' });
      }
      if (fromVal) {
        sql += ` AND date(l.completed_at) >= date(?)`;
        params.push(fromVal);
      }
      if (toVal) {
        sql += ` AND date(l.completed_at) <= date(?)`;
        params.push(toVal);
      }
    }

    if (task_id) {
      sql += ` AND l.task_id = ?`;
      params.push(task_id);
    }

    sql += ' ORDER BY l.completed_at DESC';

    const stmt = db.prepare(sql);
    const logs = stmt.all(...params);
    res.json({ logs });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST / — Create log
router.post('/', (req, res) => {
  try {
    const { task_id, done_by, minutes, amount, note } = req.body;

    if (!task_id || typeof task_id !== 'string') {
      return res.status(400).json({ error: 'task_id est requis' });
    }
    const task = db.prepare('SELECT id FROM tasks WHERE id = ?').get(task_id);
    if (!task) {
      return res.status(400).json({ error: 'task_id doit correspondre à une tâche existante' });
    }

    if (!done_by || typeof done_by !== 'string') {
      return res.status(400).json({ error: 'done_by est requis' });
    }
    if (!DONE_BY_OPTIONS.includes(done_by)) {
      return res.status(400).json({ error: 'done_by doit être damien ou lucie' });
    }

    if (minutes === undefined || minutes === null) {
      return res.status(400).json({ error: 'minutes est requis' });
    }
    const mins = parseInt(minutes, 10);
    if (isNaN(mins) || mins < 1 || mins > 480) {
      return res.status(400).json({ error: 'minutes doit être entre 1 et 480' });
    }

    let amt = 0;
    if (amount !== undefined && amount !== null) {
      amt = parseFloat(amount);
      if (isNaN(amt) || amt < 0) {
        return res.status(400).json({ error: 'amount doit être >= 0' });
      }
    }

    if (note !== undefined && note !== null) {
      if (typeof note !== 'string') {
        return res.status(400).json({ error: 'note doit être une chaîne' });
      }
      if (note.length > 500) {
        return res.status(400).json({ error: 'note ne doit pas dépasser 500 caractères' });
      }
    }

    const stmt = db.prepare(`
      INSERT INTO logs (task_id, done_by, minutes, amount, note)
      VALUES (?, ?, ?, ?, ?)
    `);
    const result = stmt.run(task_id, done_by, mins, amt, note || null);
    const log = db.prepare(`
      SELECT l.id, l.task_id, l.done_by, l.minutes, l.amount, l.note, l.completed_at,
             t.name AS task_name
      FROM logs l
      LEFT JOIN tasks t ON t.id = l.task_id
      WHERE l.id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json({ log });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT') {
      return res.status(400).json({ error: err.message });
    }
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// PUT /:id — Update log (partial update)
router.put('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ error: 'id invalide' });
    }
    const existing = db.prepare('SELECT * FROM logs WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Log non trouvé' });
    }

    const { task_id, done_by, minutes, amount, note } = req.body;
    const updates = [];
    const values = [];

    if (task_id !== undefined) {
      if (!task_id || typeof task_id !== 'string') {
        return res.status(400).json({ error: 'task_id doit être une chaîne non vide' });
      }
      const task = db.prepare('SELECT id FROM tasks WHERE id = ?').get(task_id);
      if (!task) {
        return res.status(400).json({ error: 'task_id doit correspondre à une tâche existante' });
      }
      updates.push('task_id = ?');
      values.push(task_id);
    }
    if (done_by !== undefined) {
      if (!DONE_BY_OPTIONS.includes(done_by)) {
        return res.status(400).json({ error: 'done_by doit être damien ou lucie' });
      }
      updates.push('done_by = ?');
      values.push(done_by);
    }
    if (minutes !== undefined) {
      const mins = parseInt(minutes, 10);
      if (isNaN(mins) || mins < 1 || mins > 480) {
        return res.status(400).json({ error: 'minutes doit être entre 1 et 480' });
      }
      updates.push('minutes = ?');
      values.push(mins);
    }
    if (amount !== undefined) {
      const amt = parseFloat(amount);
      if (isNaN(amt) || amt < 0) {
        return res.status(400).json({ error: 'amount doit être >= 0' });
      }
      updates.push('amount = ?');
      values.push(amt);
    }
    if (note !== undefined) {
      if (note !== null && typeof note !== 'string') {
        return res.status(400).json({ error: 'note doit être une chaîne ou null' });
      }
      if (note && note.length > 500) {
        return res.status(400).json({ error: 'note ne doit pas dépasser 500 caractères' });
      }
      updates.push('note = ?');
      values.push(note);
    }

    if (updates.length === 0) {
      const log = db.prepare(`
        SELECT l.id, l.task_id, l.done_by, l.minutes, l.amount, l.note, l.completed_at,
               t.name AS task_name
        FROM logs l
        LEFT JOIN tasks t ON t.id = l.task_id
        WHERE l.id = ?
      `).get(id);
      return res.json({ log });
    }

    values.push(id);
    db.prepare(`UPDATE logs SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    const log = db.prepare(`
      SELECT l.id, l.task_id, l.done_by, l.minutes, l.amount, l.note, l.completed_at,
             t.name AS task_name
      FROM logs l
      LEFT JOIN tasks t ON t.id = l.task_id
      WHERE l.id = ?
    `).get(id);

    res.json({ log });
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
    const result = db.prepare('DELETE FROM logs WHERE id = ?').run(id);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Log non trouvé' });
    }
    res.json({ message: 'Entrée supprimée' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
