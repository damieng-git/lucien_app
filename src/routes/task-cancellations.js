const router = require('express').Router();
const db = require('../db');

const CANCELLED_BY_OPTIONS = ['damien', 'lucie'];

// GET / — Query: ?task_id=X
router.get('/', (req, res) => {
  try {
    const { task_id } = req.query;
    let sql = 'SELECT * FROM task_cancellations WHERE 1=1';
    const params = [];

    if (task_id) {
      sql += ' AND task_id = ?';
      params.push(task_id);
    }

    sql += ' ORDER BY cancelled_at DESC';
    const cancellations = db.prepare(sql).all(...params);
    res.json({ cancellations });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST /
router.post('/', (req, res) => {
  try {
    const { task_id, cancelled_by, reason } = req.body;

    if (!task_id || typeof task_id !== 'string') {
      return res.status(400).json({ error: 'task_id is required' });
    }
    const task = db.prepare('SELECT id FROM tasks WHERE id = ?').get(task_id);
    if (!task) return res.status(400).json({ error: 'task_id must reference an existing task' });

    if (!cancelled_by || !CANCELLED_BY_OPTIONS.includes(cancelled_by)) {
      return res.status(400).json({ error: `cancelled_by must be one of: ${CANCELLED_BY_OPTIONS.join(', ')}` });
    }

    const stmt = db.prepare(`
      INSERT INTO task_cancellations (task_id, cancelled_by, reason)
      VALUES (?, ?, ?)
    `);
    const result = stmt.run(task_id, cancelled_by, reason || null);
    const cancellation = db.prepare('SELECT * FROM task_cancellations WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ cancellation });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT') return res.status(400).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
