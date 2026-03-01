const router = require('express').Router();
const db = require('../db');

const USER_OPTIONS = ['damien', 'lucie'];
const STATUS_OPTIONS = ['pending', 'accepted', 'declined', 'done'];

// GET / — Query: ?for=lucie, ?status=pending. Join with tasks for task_name
router.get('/', (req, res) => {
  try {
    const { for: forUser, status } = req.query;
    let sql = `
      SELECT r.*, t.name AS task_name
      FROM requests r
      LEFT JOIN tasks t ON t.id = r.task_id
      WHERE 1=1
    `;
    const params = [];

    if (forUser) {
      if (!USER_OPTIONS.includes(forUser)) {
        return res.status(400).json({ error: `for must be one of: ${USER_OPTIONS.join(', ')}` });
      }
      sql += ' AND r.assigned_to = ?';
      params.push(forUser);
    }
    if (status) {
      if (!STATUS_OPTIONS.includes(status)) {
        return res.status(400).json({ error: `status must be one of: ${STATUS_OPTIONS.join(', ')}` });
      }
      sql += ' AND r.status = ?';
      params.push(status);
    }

    sql += ' ORDER BY r.created_at DESC';
    const requests = db.prepare(sql).all(...params);
    res.json({ requests });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST /
router.post('/', (req, res) => {
  try {
    const { task_id, requested_by, assigned_to, due_date, note } = req.body;

    if (!task_id || typeof task_id !== 'string') {
      return res.status(400).json({ error: 'task_id is required' });
    }
    const task = db.prepare('SELECT id FROM tasks WHERE id = ?').get(task_id);
    if (!task) return res.status(400).json({ error: 'task_id must reference an existing task' });

    if (!requested_by || !USER_OPTIONS.includes(requested_by)) {
      return res.status(400).json({ error: `requested_by must be one of: ${USER_OPTIONS.join(', ')}` });
    }
    if (!assigned_to || !USER_OPTIONS.includes(assigned_to)) {
      return res.status(400).json({ error: `assigned_to must be one of: ${USER_OPTIONS.join(', ')}` });
    }
    if (requested_by === assigned_to) {
      return res.status(400).json({ error: 'requested_by and assigned_to must be different' });
    }

    const stmt = db.prepare(`
      INSERT INTO requests (task_id, requested_by, assigned_to, due_date, note)
      VALUES (?, ?, ?, ?, ?)
    `);
    const result = stmt.run(task_id, requested_by, assigned_to, due_date || null, note || null);
    const request = db.prepare(`
      SELECT r.*, t.name AS task_name
      FROM requests r
      LEFT JOIN tasks t ON t.id = r.task_id
      WHERE r.id = ?
    `).get(result.lastInsertRowid);
    res.status(201).json({ request });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT') return res.status(400).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// PUT /:id — Update status. When status=done, auto-create log entry
router.put('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
    const existing = db.prepare(`
      SELECT r.*, t.name AS task_name, t.estimated_minutes
      FROM requests r
      LEFT JOIN tasks t ON t.id = r.task_id
      WHERE r.id = ?
    `).get(id);
    if (!existing) return res.status(404).json({ error: 'Request not found' });

    const { task_id, requested_by, assigned_to, due_date, note, status } = req.body;
    const updates = [];
    const values = [];

    if (task_id !== undefined) {
      const task = db.prepare('SELECT id FROM tasks WHERE id = ?').get(task_id);
      if (!task) return res.status(400).json({ error: 'task_id must reference an existing task' });
      updates.push('task_id = ?');
      values.push(task_id);
    }
    if (requested_by !== undefined) {
      if (!USER_OPTIONS.includes(requested_by)) return res.status(400).json({ error: `requested_by must be one of: ${USER_OPTIONS.join(', ')}` });
      updates.push('requested_by = ?');
      values.push(requested_by);
    }
    if (assigned_to !== undefined) {
      if (!USER_OPTIONS.includes(assigned_to)) return res.status(400).json({ error: `assigned_to must be one of: ${USER_OPTIONS.join(', ')}` });
      updates.push('assigned_to = ?');
      values.push(assigned_to);
    }
    if (due_date !== undefined) { updates.push('due_date = ?'); values.push(due_date || null); }
    if (note !== undefined) { updates.push('note = ?'); values.push(note || null); }
    if (status !== undefined) {
      if (!STATUS_OPTIONS.includes(status)) return res.status(400).json({ error: `status must be one of: ${STATUS_OPTIONS.join(', ')}` });
      updates.push('status = ?');
      values.push(status);
    }

    if (updates.length === 0) return res.json({ request: existing });

    const wasDone = existing.status === 'done';
    const newStatus = status !== undefined ? status : existing.status;

    values.push(id);
    db.prepare(`UPDATE requests SET ${updates.join(', ')} WHERE id = ?`).run(...values);

    // When status becomes done, auto-create log entry
    if (newStatus === 'done' && !wasDone) {
      const r = db.prepare('SELECT * FROM requests WHERE id = ?').get(id);
      const task = db.prepare('SELECT estimated_minutes FROM tasks WHERE id = ?').get(r.task_id);
      const minutes = task?.estimated_minutes || 1;
      db.prepare(`
        INSERT INTO logs (task_id, done_by, minutes, amount, note)
        VALUES (?, ?, ?, 0, ?)
      `).run(r.task_id, r.assigned_to, minutes, r.note || null);
    }

    const request = db.prepare(`
      SELECT r.*, t.name AS task_name
      FROM requests r
      LEFT JOIN tasks t ON t.id = r.task_id
      WHERE r.id = ?
    `).get(id);
    res.json({ request });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT') return res.status(400).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
