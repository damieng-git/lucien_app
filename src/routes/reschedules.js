const router = require('express').Router();
const db = require('../db');

const RESCHEDULED_BY_OPTIONS = ['damien', 'lucie'];

// GET /:task_id/active — Return most recent reschedule if new_date is in the future, else null
// Must be defined before generic GET to avoid matching issues (no GET / in reschedules)
router.get('/:task_id/active', (req, res) => {
  try {
    const { task_id } = req.params;
    const task = db.prepare('SELECT id FROM tasks WHERE id = ?').get(task_id);
    if (!task) return res.status(404).json({ error: 'Task not found' });

    const now = new Date().toISOString().slice(0, 10);
    const reschedule = db.prepare(`
      SELECT * FROM reschedules
      WHERE task_id = ? AND date(new_date) >= date(?)
      ORDER BY created_at DESC
      LIMIT 1
    `).get(task_id, now);

    res.json({ reschedule: reschedule || null });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST /
router.post('/', (req, res) => {
  try {
    const { task_id, rescheduled_by, new_date } = req.body;

    if (!task_id || typeof task_id !== 'string') {
      return res.status(400).json({ error: 'task_id is required' });
    }
    const task = db.prepare('SELECT id FROM tasks WHERE id = ?').get(task_id);
    if (!task) return res.status(400).json({ error: 'task_id must reference an existing task' });

    if (!rescheduled_by || !RESCHEDULED_BY_OPTIONS.includes(rescheduled_by)) {
      return res.status(400).json({ error: `rescheduled_by must be one of: ${RESCHEDULED_BY_OPTIONS.join(', ')}` });
    }

    if (!new_date || typeof new_date !== 'string') {
      return res.status(400).json({ error: 'new_date is required' });
    }

    const stmt = db.prepare(`
      INSERT INTO reschedules (task_id, rescheduled_by, new_date)
      VALUES (?, ?, ?)
    `);
    const result = stmt.run(task_id, rescheduled_by, new_date);
    const reschedule = db.prepare('SELECT * FROM reschedules WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ reschedule });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT') return res.status(400).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
